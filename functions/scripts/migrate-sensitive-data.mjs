import { applicationDefault, deleteApp, initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const PRIVATE_ALUNO_FIELDS = [
  'observacoes',
  'enviadoPor',
  'prioridade',
  'motivoPrioridade',
  'motivoArquivamento',
  'ficha',
  'fichaAssinada',
  'telefone',
  'portalTokenHash',
];

const FICHA_DEFAULTS = {
  observacoes: '',
  enviadoPor: null,
  prioridade: null,
  motivoPrioridade: null,
  motivoArquivamento: null,
  ficha: null,
  fichaAssinada: null,
  telefone: null,
  portalTokenHash: null,
};

function valoresIguais(left, right) {
  if (left === right) return true;
  if (left == null || right == null || typeof left !== typeof right) return false;
  if (Array.isArray(left) || Array.isArray(right)) {
    return Array.isArray(left)
      && Array.isArray(right)
      && left.length === right.length
      && left.every((value, index) => valoresIguais(value, right[index]));
  }
  if (typeof left === 'object') {
    const leftKeys = Object.keys(left).sort();
    const rightKeys = Object.keys(right).sort();
    return leftKeys.length === rightKeys.length
      && leftKeys.every((key, index) => key === rightKeys[index]
        && valoresIguais(left[key], right[key]));
  }
  return false;
}

function selecionarCamposFicha(aluno) {
  return Object.fromEntries(
    PRIVATE_ALUNO_FIELDS
      .filter((field) => Object.hasOwn(aluno, field) && aluno[field] !== undefined)
      .map((field) => [field, aluno[field]]),
  );
}

function conflitoDeCampos(payload, existing) {
  return Object.keys(payload).some((field) =>
    Object.hasOwn(existing, field) && !valoresIguais(existing[field], payload[field]),
  );
}

function fichaParaMigrar(sourceFields, targetExists) {
  return targetExists ? sourceFields : { ...FICHA_DEFAULTS, ...sourceFields };
}

function resultadoVazio(dryRun) {
  return {
    dryRun,
    planejadas: { fichas: 0, frequencias: 0, historicos: 0 },
    gravacoes: 0,
    conflitos: [],
  };
}

export class MigrationConflictError extends Error {
  constructor(conflitos, gravacoes) {
    const orientacao = gravacoes === 0
      ? 'Nenhuma gravação foi feita; resolva os conflitos antes de repetir --apply.'
      : `${gravacoes} registros foram migrados antes do conflito; não publique as regras e repita após revisar os dados.`;
    super(`Migração bloqueada: ${conflitos.length} conflito(s). ${orientacao}`);
    this.name = 'MigrationConflictError';
    this.conflitos = conflitos;
    this.gravacoes = gravacoes;
  }
}

function registrarConflito(summary, path, reason) {
  summary.conflitos.push({ path, reason });
}

async function migrarFicha(db, orgId, alunoId, dryRun, summary) {
  const studentRef = db.doc(`orgs/${orgId}/alunos/${alunoId}`);
  const fichaRef = db.doc(`orgs/${orgId}/fichas/${alunoId}`);

  const aplicarMigracao = (studentData, fichaData, fichaExiste) => {
    const sourceFields = selecionarCamposFicha(studentData);
    const payload = fichaParaMigrar(sourceFields, fichaExiste);
    if (fichaExiste && conflitoDeCampos(sourceFields, fichaData)) {
      return { conflito: 'A ficha de destino contém valores diferentes dos dados legados.' };
    }
    const camposParaRemover = Object.keys(sourceFields);
    if (fichaExiste && camposParaRemover.length === 0) return { ignorar: true };
    return { payload, camposParaRemover };
  };

  if (dryRun) {
    const [studentSnapshot, fichaSnapshot] = await Promise.all([studentRef.get(), fichaRef.get()]);
    if (!studentSnapshot.exists) return;
    const studentData = studentSnapshot.data() ?? {};
    const fichaData = fichaSnapshot.data() ?? {};
    const plan = aplicarMigracao(studentData, fichaData, fichaSnapshot.exists);
    if (plan.conflito) {
      registrarConflito(summary, fichaRef.path, plan.conflito);
    } else if (!plan.ignorar) {
      summary.planejadas.fichas += 1;
    }
    return;
  }

  const result = await db.runTransaction(async (transaction) => {
    const [studentSnapshot, fichaSnapshot] = await Promise.all([
      transaction.get(studentRef),
      transaction.get(fichaRef),
    ]);
    if (!studentSnapshot.exists) return { ignored: true };
    const plan = aplicarMigracao(
      studentSnapshot.data() ?? {},
      fichaSnapshot.data() ?? {},
      fichaSnapshot.exists,
    );
    if (plan.conflito) return { conflict: plan.conflito };
    if (plan.ignorar) return { ignored: true };

    transaction.set(fichaRef, plan.payload, { merge: true });
    if (plan.camposParaRemover.length > 0) {
      transaction.update(studentRef, Object.fromEntries(
        plan.camposParaRemover.map((field) => [field, FieldValue.delete()]),
      ));
    }
    return { migrated: true };
  });

  if (result.conflict) {
    registrarConflito(summary, fichaRef.path, result.conflict);
    throw new MigrationConflictError(summary.conflitos, summary.gravacoes);
  }
  else if (result.migrated) {
    summary.planejadas.fichas += 1;
    summary.gravacoes += 1;
  }
}

function prepararDocumentoRelacionado({ collectionName, data, orgId }) {
  const alunoId = data.alunoId;
  if (typeof alunoId !== 'string' || !alunoId) {
    return { conflict: 'O registro legado não possui alunoId válido.' };
  }
  if (collectionName === 'frequencia') {
    if (data.orgId != null && data.orgId !== orgId) {
      return { conflict: 'orgId do registro de frequência não corresponde à organização.' };
    }
    if (data.scope != null && data.scope !== 'student-frequency') {
      return { conflict: 'Marcador de escopo de frequência inesperado.' };
    }
    return { alunoId, payload: { ...data, scope: 'student-frequency', orgId } };
  }
  return { alunoId, payload: data };
}

async function migrarColecaoAninhada(db, orgId, collectionName, dryRun, summary) {
  const legacyCollection = db.collection(`orgs/${orgId}/${collectionName}`);
  const legacySnapshot = await legacyCollection.get();
  const targetCollection = collectionName === 'frequencia' ? 'frequencia' : 'historico';
  const summaryKey = collectionName === 'frequencia' ? 'frequencias' : 'historicos';

  for (const legacyDoc of legacySnapshot.docs) {
    const sourceRef = legacyDoc.ref;
    const prepared = prepararDocumentoRelacionado({
      collectionName,
      data: legacyDoc.data(),
      orgId,
    });
    if (prepared.conflict) {
      registrarConflito(summary, sourceRef.path, prepared.conflict);
      if (!dryRun) throw new MigrationConflictError(summary.conflitos, summary.gravacoes);
      continue;
    }

    const studentRef = db.doc(`orgs/${orgId}/alunos/${prepared.alunoId}`);
    const targetRef = db.doc(
      `orgs/${orgId}/alunos/${prepared.alunoId}/${targetCollection}/${legacyDoc.id}`,
    );
    if (dryRun) {
      const [studentSnapshot, targetSnapshot] = await Promise.all([studentRef.get(), targetRef.get()]);
      if (!studentSnapshot.exists) {
        registrarConflito(summary, sourceRef.path, 'O aluno referenciado não existe.');
      } else if (targetSnapshot.exists && conflitoDeCampos(prepared.payload, targetSnapshot.data() ?? {})) {
        registrarConflito(summary, targetRef.path, 'O documento de destino contém valores diferentes.');
      } else {
        summary.planejadas[summaryKey] += 1;
      }
      continue;
    }

    const result = await db.runTransaction(async (transaction) => {
      const [sourceSnapshot, studentSnapshot, targetSnapshot] = await Promise.all([
        transaction.get(sourceRef),
        transaction.get(studentRef),
        transaction.get(targetRef),
      ]);
      if (!sourceSnapshot.exists) return { ignored: true };
      if (!studentSnapshot.exists) return { conflict: 'O aluno referenciado não existe.' };

      const current = prepararDocumentoRelacionado({
        collectionName,
        data: sourceSnapshot.data() ?? {},
        orgId,
      });
      if (current.conflict) return { conflict: current.conflict };
      if (current.alunoId !== prepared.alunoId) return { conflict: 'alunoId mudou durante a migração.' };
      if (targetSnapshot.exists && conflitoDeCampos(current.payload, targetSnapshot.data() ?? {})) {
        return { conflict: 'O documento de destino contém valores diferentes.' };
      }

      transaction.set(targetRef, current.payload, { merge: true });
      transaction.delete(sourceRef);
      return { migrated: true };
    });

    if (result.conflict) {
      registrarConflito(summary, targetRef.path, result.conflict);
      throw new MigrationConflictError(summary.conflitos, summary.gravacoes);
    }
    else if (result.migrated) {
      summary.planejadas[summaryKey] += 1;
      summary.gravacoes += 1;
    }
  }
}

export async function runSensitiveDataMigration({ db, orgId, apply = false }) {
  if (!db) throw new Error('Firestore Admin precisa ser fornecido.');
  if (typeof orgId !== 'string' || !orgId.trim()) throw new Error('orgId é obrigatório.');
  const students = await db.collection(`orgs/${orgId}/alunos`).get();

  if (apply) {
    const preflight = resultadoVazio(true);
    for (const student of students.docs) {
      await migrarFicha(db, orgId, student.id, true, preflight);
    }
    await migrarColecaoAninhada(db, orgId, 'frequencia', true, preflight);
    await migrarColecaoAninhada(db, orgId, 'historico', true, preflight);
    if (preflight.conflitos.length > 0) {
      throw new MigrationConflictError(preflight.conflitos, 0);
    }
  }

  const summary = resultadoVazio(!apply);

  for (const student of students.docs) {
    await migrarFicha(db, orgId, student.id, !apply, summary);
  }
  await migrarColecaoAninhada(db, orgId, 'frequencia', !apply, summary);
  await migrarColecaoAninhada(db, orgId, 'historico', !apply, summary);
  return summary;
}

function argumento(args, flag) {
  const igual = args.find((value) => value.startsWith(`${flag}=`));
  if (igual) return igual.slice(flag.length + 1);
  const index = args.indexOf(flag);
  return index >= 0 ? args[index + 1] : undefined;
}

export async function runMigrationCli(args = process.argv.slice(2), environment = process.env) {
  const projectId = argumento(args, '--project-id');
  const orgId = argumento(args, '--org-id');
  const apply = args.includes('--apply');
  if (!projectId || !orgId) {
    throw new Error('Informe --project-id e --org-id. A migração é dry-run por padrão; use --apply para gravar.');
  }
  if (apply && projectId.startsWith('demo-') && !environment.FIRESTORE_EMULATOR_HOST) {
    throw new Error('Escritas no projeto demo só são permitidas com o Firestore Emulator ativo.');
  }

  const app = initializeApp({
    projectId,
    ...(environment.FIRESTORE_EMULATOR_HOST ? {} : { credential: applicationDefault() }),
  }, `migrate-${Date.now()}`);
  try {
    const summary = await runSensitiveDataMigration({ db: getFirestore(app), orgId, apply });
    console.log(JSON.stringify({ projectId, orgId, ...summary }, null, 2));
    return summary;
  } finally {
    await deleteApp(app);
  }
}

const executedDirectly = process.argv[1]
  && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (executedDirectly) {
  runMigrationCli().catch((error) => {
    if (error instanceof MigrationConflictError) {
      console.error(JSON.stringify({
        error: error.message,
        gravacoes: error.gravacoes,
        conflitos: error.conflitos,
      }, null, 2));
    } else {
      console.error(error instanceof Error ? error.message : error);
    }
    process.exitCode = 1;
  });
}
