import { deleteApp, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { runSensitiveDataMigration } from '../scripts/migrate-sensitive-data.mjs';
import { assertSafeSeedTarget } from '../scripts/seed-emulator.mjs';

const PROJECT_ID = 'demo-ceeap-pi2';
const ORG_ID = 'ceeap-santa-helena';
const ALUNO_ID = 'aluno-legado-demo';

const legado = {
  nome: 'Aluna Legada Demo',
  instituicaoId: 'escola-demo',
  necessidadeFono: true,
  necessidadePsi: false,
  necessidadeMulti: false,
  statusFono: 'ESPERA',
  profissionalIds: ['prof-fono-demo'],
  isNew: false,
  diasFono: [],
  arquivadoEm: null,
  criadoEm: '2026-01-01T10:00:00.000Z',
  observacoes: 'Observação sintética para migração.',
  enviadoPor: 'Professora Demo',
  prioridade: null,
  motivoPrioridade: null,
  motivoArquivamento: null,
  ficha: { cgm: 'DEMO-010', telefone: '000000000', sintese: 'Observação sintética para migração.' },
  fichaAssinada: null,
  telefone: '000000000',
};

const frequenciaLegada = {
  alunoId: ALUNO_ID,
  data: '2026-01-02',
  presente: true,
  motivoAusencia: null,
  eventoStatus: null,
  atividade: null,
  profissionalId: 'prof-fono-demo',
  observacao: 'Frequência fictícia.',
  criadoEm: '2026-01-02T10:00:00.000Z',
  arquivadoEm: null,
};

let app: ReturnType<typeof initializeApp>;
let db: ReturnType<typeof getFirestore>;

async function limparBanco(): Promise<void> {
  const host = process.env.FIRESTORE_EMULATOR_HOST;
  if (!host) throw new Error('migration.test.ts só pode rodar com Firestore Emulator.');
  const response = await fetch(
    `http://${host}/emulator/v1/projects/${PROJECT_ID}/databases/(default)/documents`,
    { method: 'DELETE' },
  );
  if (!response.ok) throw new Error(`Não foi possível limpar o Firestore Emulator: ${response.status}`);
}

async function criarDadosLegados(): Promise<void> {
  await Promise.all([
    db.doc(`orgs/${ORG_ID}/alunos/${ALUNO_ID}`).set(legado),
    db.doc(`orgs/${ORG_ID}/frequencia/frequencia-legada-demo`).set(frequenciaLegada),
    db.doc(`orgs/${ORG_ID}/historico/historico-legado-demo`).set({
      alunoId: ALUNO_ID,
      autorUid: 'uid-fono-demo',
      autorNome: 'Profissional Demo',
      resumo: 'Histórico sintético.',
      criadoEm: '2026-01-03T10:00:00.000Z',
      arquivadoEm: null,
    }),
  ]);
}

beforeAll(() => {
  if (!process.env.FIRESTORE_EMULATOR_HOST) {
    throw new Error('migration.test.ts só pode rodar com Firestore Emulator.');
  }
  app = initializeApp({ projectId: PROJECT_ID }, `migration-test-${Date.now()}`);
  db = getFirestore(app);
});

beforeEach(async () => {
  await limparBanco();
});

afterAll(async () => {
  await deleteApp(app);
});

describe('migração de dados sensíveis', () => {
  it('faz dry-run sem gravar ou excluir documentos', async () => {
    await criarDadosLegados();

    const resultado = await runSensitiveDataMigration({ db, orgId: ORG_ID });

    expect(resultado).toMatchObject({
      dryRun: true,
      planejadas: { fichas: 1, frequencias: 1, historicos: 1 },
      gravacoes: 0,
      conflitos: [],
    });
    expect((await db.doc(`orgs/${ORG_ID}/alunos/${ALUNO_ID}`).get()).data()?.observacoes)
      .toBe(legado.observacoes);
    expect((await db.doc(`orgs/${ORG_ID}/fichas/${ALUNO_ID}`).get()).exists).toBe(false);
    expect((await db.doc(`orgs/${ORG_ID}/frequencia/frequencia-legada-demo`).get()).exists).toBe(true);
  });

  it('move ficha, frequência e histórico, preservando IDs e conteúdo', async () => {
    await criarDadosLegados();

    const resultado = await runSensitiveDataMigration({ db, orgId: ORG_ID, apply: true });
    const aluno = await db.doc(`orgs/${ORG_ID}/alunos/${ALUNO_ID}`).get();
    const ficha = await db.doc(`orgs/${ORG_ID}/fichas/${ALUNO_ID}`).get();
    const frequencia = await db.doc(`orgs/${ORG_ID}/alunos/${ALUNO_ID}/frequencia/frequencia-legada-demo`).get();
    const historico = await db.doc(`orgs/${ORG_ID}/alunos/${ALUNO_ID}/historico/historico-legado-demo`).get();

    expect(resultado.gravacoes).toBe(3);
    for (const campoPrivado of [
      'observacoes',
      'enviadoPor',
      'prioridade',
      'motivoPrioridade',
      'motivoArquivamento',
      'ficha',
      'fichaAssinada',
      'telefone',
      'portalTokenHash',
    ]) {
      expect(aluno.data()).not.toHaveProperty(campoPrivado);
    }
    expect(ficha.data()).toMatchObject({ observacoes: legado.observacoes, ficha: legado.ficha });
    expect(frequencia.data()).toMatchObject({
      ...frequenciaLegada,
      scope: 'student-frequency',
      orgId: ORG_ID,
    });
    expect(historico.data()?.resumo).toBe('Histórico sintético.');
    expect((await db.doc(`orgs/${ORG_ID}/frequencia/frequencia-legada-demo`).get()).exists).toBe(false);
    expect((await db.doc(`orgs/${ORG_ID}/historico/historico-legado-demo`).get()).exists).toBe(false);
  });

  it('pode ser executada novamente sem duplicar ou sobrescrever os dados', async () => {
    await criarDadosLegados();
    await runSensitiveDataMigration({ db, orgId: ORG_ID, apply: true });

    const segunda = await runSensitiveDataMigration({ db, orgId: ORG_ID, apply: true });

    expect(segunda.gravacoes).toBe(0);
    expect(segunda.conflitos).toEqual([]);
    expect((await db.collection(`orgs/${ORG_ID}/alunos/${ALUNO_ID}/frequencia`).get()).size).toBe(1);
    expect((await db.collection(`orgs/${ORG_ID}/alunos/${ALUNO_ID}/historico`).get()).size).toBe(1);
  });

  it('preserva fontes em conflito em vez de sobrescrever uma ficha existente', async () => {
    await criarDadosLegados();
    await db.doc(`orgs/${ORG_ID}/fichas/${ALUNO_ID}`).set({ observacoes: 'Valor revisado pela gestão.' });

    await expect(runSensitiveDataMigration({ db, orgId: ORG_ID, apply: true }))
      .rejects.toMatchObject({ name: 'MigrationConflictError', gravacoes: 0 });

    expect((await db.doc(`orgs/${ORG_ID}/alunos/${ALUNO_ID}/frequencia/frequencia-legada-demo`).get()).exists)
      .toBe(false);
    expect((await db.doc(`orgs/${ORG_ID}/alunos/${ALUNO_ID}`).get()).data()?.observacoes)
      .toBe(legado.observacoes);
    expect((await db.doc(`orgs/${ORG_ID}/fichas/${ALUNO_ID}`).get()).data()?.observacoes)
      .toBe('Valor revisado pela gestão.');
    expect((await db.doc(`orgs/${ORG_ID}/frequencia/frequencia-legada-demo`).get()).exists).toBe(true);
    expect((await db.doc(`orgs/${ORG_ID}/historico/historico-legado-demo`).get()).exists).toBe(true);
  });

  it('bloqueia toda a aplicação se houver um registro legado malformado', async () => {
    await criarDadosLegados();
    await db.doc(`orgs/${ORG_ID}/frequencia/frequencia-sem-aluno`).set({ presente: true });

    await expect(runSensitiveDataMigration({ db, orgId: ORG_ID, apply: true }))
      .rejects.toMatchObject({ name: 'MigrationConflictError', gravacoes: 0 });
    expect((await db.doc(`orgs/${ORG_ID}/fichas/${ALUNO_ID}`).get()).exists).toBe(false);
    expect((await db.doc(`orgs/${ORG_ID}/alunos/${ALUNO_ID}`).get()).data()?.observacoes)
      .toBe(legado.observacoes);
    expect((await db.doc(`orgs/${ORG_ID}/frequencia/frequencia-legada-demo`).get()).exists).toBe(true);
  });
});

describe('proteção do seed do Emulator', () => {
  it('só aceita o projeto demo e endpoints Auth/Firestore locais', () => {
    expect(() => assertSafeSeedTarget({
      projectId: PROJECT_ID,
      firestoreHost: '127.0.0.1:8080',
      authHost: '127.0.0.1:9099',
    })).not.toThrow();
    expect(() => assertSafeSeedTarget({
      projectId: 'producao-ceeap',
      firestoreHost: '127.0.0.1:8080',
      authHost: '127.0.0.1:9099',
    })).toThrow(/demo-ceeap-pi2/);
    expect(() => assertSafeSeedTarget({
      projectId: PROJECT_ID,
      firestoreHost: 'firestore.googleapis.com:443',
      authHost: '127.0.0.1:9099',
    })).toThrow(/localhost/);
  });

  it('versiona somente contas e exemplos sintéticos', () => {
    const fixture = JSON.parse(readFileSync(resolve(process.cwd(), 'emulator/seed-data.json'), 'utf8')) as {
      users: { email: string; password: string }[];
    };
    const emails = fixture.users.map((user) => user.email);
    const passwords = fixture.users.map((user) => user.password);

    expect(emails.every((email) => email.endsWith('@demo.ceeap.test'))).toBe(true);
    expect(passwords.every((password) => password === 'DemoSenha2026!')).toBe(true);
    expect(JSON.stringify(fixture)).not.toMatch(/@(gmail|outlook|yahoo)\.com/i);
  });
});
