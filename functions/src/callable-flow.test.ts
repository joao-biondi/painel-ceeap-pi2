import { deleteApp as deleteAdminApp, initializeApp as initializeAdminApp } from 'firebase-admin/app';
import { getFirestore as getAdminFirestore } from 'firebase-admin/firestore';
import { initializeApp as initializeWebApp, deleteApp as deleteWebApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, signInAnonymously, signOut } from 'firebase/auth';
import { connectFunctionsEmulator, getFunctions, httpsCallable } from 'firebase/functions';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

const PROJECT_ID = 'demo-ceeap-pi2';
const ORG_ID = 'ceeap-santa-helena';
const TOKEN = 'a'.repeat(32);

const ficha = {
  cgm: 'DEMO-001',
  dataNascimento: '2018-04-10',
  sexo: 'Feminino',
  anoSerie: '2º ano',
  turma: 'A',
  periodo: 'Matutino',
  mae: 'Responsável Demo',
  pai: '',
  endereco: 'Rua de Teste, 1',
  telefone: '(45) 99999-0000',
  dataEncaminhamento: '2026-11-28',
  sintese: 'Texto fictício do encaminhamento.',
  pergunta1: '',
  pergunta2: '',
  pergunta3: '',
  pergunta4: '',
  pergunta5: 'Fonoaudiologia',
  respProfessor: 'Professora Demo',
  respDiretor: 'Diretor Demo',
  respCoordenador: '',
  respPsicopedagogo: '',
};

const referral = {
  nome: 'Aluna Demo',
  instituicaoId: 'escola-demo',
  necessidadeFono: true,
  necessidadePsi: false,
  necessidadeMulti: false,
  observacoes: ficha.sintese,
  ficha,
  prioridade: '',
  motivoPrioridade: '',
  enviadoPor: 'Professora Demo',
};

let adminApp: ReturnType<typeof initializeAdminApp>;
let webApp: ReturnType<typeof initializeWebApp>;
const auth = () => getAuth(webApp);
const functions = () => getFunctions(webApp, 'us-central1');
const adminDb = () => getAdminFirestore(adminApp);

async function limparFirestoreEmulado(): Promise<void> {
  const response = await fetch(
    `http://127.0.0.1:8080/emulator/v1/projects/${PROJECT_ID}/databases/(default)/documents`,
    { method: 'DELETE' },
  );
  if (!response.ok) throw new Error(`Falha ao limpar o Firestore Emulator: ${response.status}`);
}

beforeAll(() => {
  if (!process.env.FIRESTORE_EMULATOR_HOST || !process.env.FIREBASE_AUTH_EMULATOR_HOST) {
    throw new Error('Callable flow só pode rodar com Auth/Firestore Emulator.');
  }
  adminApp = initializeAdminApp({ projectId: PROJECT_ID }, `callable-admin-${Date.now()}`);
  webApp = initializeWebApp(
    { apiKey: 'demo-api-key', authDomain: 'localhost', projectId: PROJECT_ID, appId: 'demo-app' },
    `callable-web-${Date.now()}`,
  );
  connectAuthEmulator(auth(), 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFunctionsEmulator(functions(), '127.0.0.1', 5001);
});

beforeEach(async () => {
  await signOut(auth());
  await limparFirestoreEmulado();
  await adminDb().doc(`orgs/${ORG_ID}/tokens/${TOKEN}`).set({
    instituicaoId: 'escola-demo',
    professores: ['Professora Demo'],
  });
  await adminDb().doc(`orgs/${ORG_ID}/instituicoes/escola-demo`).set({
    nome: 'Escola Demo',
    tipo: 'ESCOLA',
    arquivadoEm: null,
  });
});

afterAll(async () => {
  await deleteWebApp(webApp);
  await deleteAdminApp(adminApp);
});

describe('portal callables', () => {
  it('creates operational and private records for a valid anonymous referral', async () => {
    await signInAnonymously(auth());
    const callable = httpsCallable(functions(), 'submitPortalReferral');
    const result = await callable({ token: TOKEN, referral });
    const alunoId = (result.data as { alunoId: string }).alunoId;

    expect(alunoId).toBeTruthy();
    const aluno = await adminDb().doc(`orgs/${ORG_ID}/alunos/${alunoId}`).get();
    const privateFicha = await adminDb().doc(`orgs/${ORG_ID}/fichas/${alunoId}`).get();
    expect(aluno.data()).toMatchObject({ nome: referral.nome, instituicaoId: 'escola-demo', isNew: true });
    expect(aluno.data()).not.toHaveProperty('ficha');
    expect(privateFicha.data()?.ficha).toEqual(ficha);
  });

  it('rejects an unknown token without creating any records', async () => {
    await signInAnonymously(auth());
    const callable = httpsCallable(functions(), 'submitPortalReferral');

    await expect(callable({ token: 'b'.repeat(32), referral })).rejects.toMatchObject({
      code: 'functions/permission-denied',
    });
    expect((await adminDb().collection(`orgs/${ORG_ID}/alunos`).get()).empty).toBe(true);
  });
});
