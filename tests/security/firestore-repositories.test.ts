import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { doc, getDoc } from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { Aluno, RegistroFrequencia } from '../../src/types/dominio';
import { criarRepositorioAlunosFirestore } from '../../src/lib/repositorio-alunos-firestore';
import { criarRepositorioFrequenciaFirestore } from '../../src/lib/repositorio-frequencia-firestore';
import {
  IDS,
  ORG_ID,
  PROJECT_ID,
  seedSecurityTestData,
  staffFirestore,
  TEST_UIDS,
} from './firestore-test-data';

let environment: RulesTestEnvironment;

const novoAluno: Omit<Aluno, 'id' | 'criadoEm' | 'arquivadoEm'> = {
  nome: 'Aluna de teste',
  instituicaoId: 'escola-demo',
  necessidadeFono: true,
  necessidadePsi: false,
  necessidadeMulti: false,
  statusFono: 'ESPERA',
  statusPsi: null,
  statusMulti: null,
  profissionalIds: [],
  isNew: false,
  diasFono: [],
  diasPsi: [],
  diasMulti: [],
  observacoes: 'Observação privada de teste.',
  enviadoPor: 'Professora Demo',
  prioridade: 'Prioridade sintética',
  motivoPrioridade: 'Motivo fictício.',
  motivoArquivamento: null,
  ficha: null,
  fichaAssinada: null,
  telefone: '000000000',
  portalTokenHash: 'a'.repeat(64),
};

beforeAll(async () => {
  environment = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: { rules: readFileSync(resolve(process.cwd(), 'firestore.rules'), 'utf8') },
  });
});

beforeEach(async () => {
  await environment.clearFirestore();
  await seedSecurityTestData(environment);
});

afterAll(async () => {
  await environment.cleanup();
});

describe('repositórios Firestore com dados separados', () => {
  it('grava os campos operacionais e privados em documentos separados', async () => {
    const db = staffFirestore(environment, TEST_UIDS.manager);
    const repo = criarRepositorioAlunosFirestore({ db, orgId: ORG_ID, papel: 'gestora' });

    const alunoId = await assertSucceeds(repo.criar(novoAluno));
    const operacional = await assertSucceeds(getDoc(doc(db, 'orgs', ORG_ID, 'alunos', alunoId)));
    const ficha = await assertSucceeds(getDoc(doc(db, 'orgs', ORG_ID, 'fichas', alunoId)));

    expect(operacional.data()).toMatchObject({ nome: 'Aluna de teste', instituicaoId: 'escola-demo' });
    expect(operacional.data()).not.toHaveProperty('observacoes');
    expect(operacional.data()).not.toHaveProperty('telefone');
    expect(operacional.data()).not.toHaveProperty('ficha');
    expect(operacional.data()).not.toHaveProperty('portalTokenHash');
    expect(ficha.data()).toMatchObject({
      observacoes: 'Observação privada de teste.',
      telefone: '000000000',
      portalTokenHash: 'a'.repeat(64),
    });

    await assertSucceeds(repo.atualizar(alunoId, {
      nome: 'Nome operacional atualizado',
      observacoes: 'Nova observação privada.',
    }));
    const operationalAfter = await getDoc(doc(db, 'orgs', ORG_ID, 'alunos', alunoId));
    const fichaAfter = await getDoc(doc(db, 'orgs', ORG_ID, 'fichas', alunoId));
    expect(operationalAfter.data()?.nome).toBe('Nome operacional atualizado');
    expect(operationalAfter.data()).not.toHaveProperty('observacoes');
    expect(fichaAfter.data()?.observacoes).toBe('Nova observação privada.');
  });

  it('grava frequência sob o aluno com marcadores de organização e escopo', async () => {
    const db = staffFirestore(environment, TEST_UIDS.manager);
    const repo = criarRepositorioFrequenciaFirestore({ db, orgId: ORG_ID, papel: 'gestora' });
    const input: Omit<RegistroFrequencia, 'id' | 'criadoEm' | 'arquivadoEm' | 'scope' | 'orgId'> = {
      alunoId: IDS.fonoStudent,
      data: '2026-11-29',
      presente: true,
      motivoAusencia: null,
      eventoStatus: null,
      atividade: null,
      profissionalId: 'prof-fono-demo',
      observacao: 'Registro fictício.',
    };

    const registroId = await assertSucceeds(repo.criar(input));
    const registro = await assertSucceeds(getDoc(doc(
      db,
      'orgs', ORG_ID, 'alunos', IDS.fonoStudent, 'frequencia', registroId,
    )));

    expect(registro.data()).toMatchObject({
      scope: 'student-frequency',
      orgId: ORG_ID,
      alunoId: IDS.fonoStudent,
      observacao: 'Registro fictício.',
    });
  });

  it('lê frequência por subcoleção para gestores, recepção e profissional vinculado', async () => {
    const esperaRegistros = (repo: ReturnType<typeof criarRepositorioFrequenciaFirestore>, esperado: number) =>
      new Promise<RegistroFrequencia[]>((resolve, reject) => {
        let cancelar = () => {};
        const timeout = setTimeout(() => {
          cancelar();
          reject(new Error('Timeout observando as subcoleções de frequência.'));
        }, 5000);
        cancelar = repo.observar((registros) => {
          if (registros.length < esperado) return;
          clearTimeout(timeout);
          cancelar();
          resolve(registros);
        }, (erro) => {
          clearTimeout(timeout);
          cancelar();
          reject(erro);
        });
      });

    const managerRepo = criarRepositorioFrequenciaFirestore({
      db: staffFirestore(environment, TEST_UIDS.manager),
      orgId: ORG_ID,
      papel: 'gestora',
    });
    const receptionistRepo = criarRepositorioFrequenciaFirestore({
      db: staffFirestore(environment, TEST_UIDS.receptionist),
      orgId: ORG_ID,
      papel: 'recepcionista',
    });
    const professionalRepo = criarRepositorioFrequenciaFirestore({
      db: staffFirestore(environment, TEST_UIDS.fono),
      orgId: ORG_ID,
      papel: 'profissional',
      profissionalId: 'prof-fono-demo',
    });

    const [managerRows, receptionRows, professionalRows] = await Promise.all([
      esperaRegistros(managerRepo, 2),
      esperaRegistros(receptionistRepo, 2),
      esperaRegistros(professionalRepo, 1),
    ]);
    expect(managerRows).toHaveLength(2);
    expect(receptionRows).toHaveLength(2);
    expect(professionalRows.map((row) => row.alunoId)).toEqual([IDS.fonoStudent]);
  });
});
