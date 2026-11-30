import { createHash } from 'node:crypto';
import { deleteApp, initializeApp } from 'firebase-admin/app';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  createPortalService,
  mapPortalServiceError,
  PORTAL_INTERNAL_ERROR_MESSAGE,
  PortalServiceError,
} from './portal-service';

const PROJECT_ID = 'demo-ceeap-pi2';
const ORG_ID = 'ceeap-santa-helena';
const TOKEN = 'a'.repeat(32);
const ANON_CALLER = { uid: 'uid-escola-demo', signInProvider: 'anonymous' };
const FIXED_NOW = new Date('2026-11-28T12:00:00.000Z');

const fichaValida = {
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
  observacoes: fichaValida.sintese,
  ficha: fichaValida,
  prioridade: '',
  motivoPrioridade: '',
  enviadoPor: 'Professora Demo',
};

let firestore: Firestore;
let app: ReturnType<typeof initializeApp>;
let service: ReturnType<typeof createPortalService>;

async function limparFirestoreEmulado(): Promise<void> {
  if (!process.env.FIRESTORE_EMULATOR_HOST) {
    throw new Error('Este teste só pode usar o Firestore Emulator.');
  }
  const response = await fetch(
    `http://127.0.0.1:8080/emulator/v1/projects/${PROJECT_ID}/databases/(default)/documents`,
    { method: 'DELETE' },
  );
  if (!response.ok) throw new Error(`Falha ao limpar o Firestore Emulator: ${response.status}`);
}

async function criarTokenAtivo(token = TOKEN, instituicaoId = 'escola-demo'): Promise<void> {
  await firestore.doc(`orgs/${ORG_ID}/tokens/${token}`).set({
    instituicaoId,
    professores: ['Professora Demo'],
  });
  await firestore.doc(`orgs/${ORG_ID}/instituicoes/${instituicaoId}`).set({
    nome: 'Escola Demo',
    tipo: 'ESCOLA',
    arquivadoEm: null,
  });
}

beforeAll(() => {
  process.env.FIRESTORE_EMULATOR_HOST ??= '127.0.0.1:8080';
  process.env.GCLOUD_PROJECT ??= PROJECT_ID;
  app = initializeApp({ projectId: PROJECT_ID }, `portal-service-tests-${Date.now()}`);
  firestore = getFirestore(app);
  service = createPortalService({
    db: firestore,
    orgId: ORG_ID,
    now: () => new Date(FIXED_NOW),
  });
});

beforeEach(async () => {
  await limparFirestoreEmulado();
  await criarTokenAtivo();
});

afterAll(async () => {
  await deleteApp(app);
});

describe('submitPortalReferral', () => {
  it('writes operational data separately from private ficha data', async () => {
    const result = await service.submitPortalReferral(ANON_CALLER, { token: TOKEN, referral });
    const aluno = await firestore.doc(`orgs/${ORG_ID}/alunos/${result.alunoId}`).get();
    const ficha = await firestore.doc(`orgs/${ORG_ID}/fichas/${result.alunoId}`).get();

    expect(aluno.data()).toMatchObject({
      nome: referral.nome,
      instituicaoId: referral.instituicaoId,
      profissionalIds: [],
      isNew: true,
      arquivadoEm: null,
    });
    expect(aluno.data()).not.toHaveProperty('ficha');
    expect(aluno.data()).not.toHaveProperty('observacoes');
    expect(ficha.data()).toMatchObject({
      ficha: fichaValida,
      observacoes: referral.observacoes,
    });
    expect(ficha.data()?.portalTokenHash).not.toBe(TOKEN);
  });

  it('rejects an unknown or revoked portal token without writing', async () => {
    await expect(
      service.submitPortalReferral(ANON_CALLER, { token: 'b'.repeat(32), referral }),
    ).rejects.toMatchObject({ code: 'permission-denied' });
    const alunos = await firestore.collection(`orgs/${ORG_ID}/alunos`).get();
    expect(alunos.empty).toBe(true);
  });

  it('rejects a referral whose institution differs from the token', async () => {
    await expect(
      service.submitPortalReferral(ANON_CALLER, {
        token: TOKEN,
        referral: { ...referral, instituicaoId: 'outra-escola' },
      }),
    ).rejects.toMatchObject({ code: 'permission-denied' });
    const alunos = await firestore.collection(`orgs/${ORG_ID}/alunos`).get();
    expect(alunos.empty).toBe(true);
  });

  it('requires an anonymous authenticated caller', async () => {
    await expect(
      service.submitPortalReferral({ uid: 'uid-prof', signInProvider: 'password' }, {
        token: TOKEN,
        referral,
      }),
    ).rejects.toBeInstanceOf(PortalServiceError);
  });
});

describe('attachSignedReferral', () => {
  it('confirms token ownership before decoding the submitted PDF', async () => {
    const { alunoId } = await service.submitPortalReferral(ANON_CALLER, { token: TOKEN, referral });

    await expect(service.attachSignedReferral(ANON_CALLER, {
      token: 'b'.repeat(32),
      alunoId,
      fichaAssinada: { nomeArquivo: '', dataUrl: 'payload inválido' },
    })).rejects.toMatchObject({ code: 'permission-denied' });
  });

  it('limits malformed attachment attempts separately from referral submissions', async () => {
    const limitedService = createPortalService({
      db: firestore,
      orgId: ORG_ID,
      now: () => new Date(FIXED_NOW),
      rateLimits: { perHour: 1, perDay: 1 },
    });
    const { alunoId } = await limitedService.submitPortalReferral(ANON_CALLER, { token: TOKEN, referral });
    const invalidPdf = { nomeArquivo: 'ficha.pdf', dataUrl: 'conteúdo inválido' };

    await expect(limitedService.attachSignedReferral(ANON_CALLER, {
      token: TOKEN,
      alunoId,
      fichaAssinada: invalidPdf,
    })).rejects.toMatchObject({ code: 'invalid-argument' });
    await expect(limitedService.attachSignedReferral(ANON_CALLER, {
      token: TOKEN,
      alunoId,
      fichaAssinada: invalidPdf,
    })).rejects.toMatchObject({ code: 'resource-exhausted' });

    const tokenHash = createHash('sha256').update(TOKEN).digest('hex');
    expect((await firestore.doc(`orgs/${ORG_ID}/portalRateLimits/${tokenHash}_submission`).get()).data()?.enviosNoDia)
      .toBe(1);
    expect((await firestore.doc(`orgs/${ORG_ID}/portalRateLimits/${tokenHash}_attachment`).get()).data()?.enviosNoDia)
      .toBe(1);
  });

  it('requires a live matching token and a still-new referral', async () => {
    const { alunoId } = await service.submitPortalReferral(ANON_CALLER, { token: TOKEN, referral });
    const signedPdf = {
      nomeArquivo: 'ficha-demo.pdf',
      dataUrl: 'data:application/pdf;base64,JVBERi0xLjQ=',
    };

    await expect(
      service.attachSignedReferral(ANON_CALLER, {
        token: 'b'.repeat(32),
        alunoId,
        fichaAssinada: signedPdf,
      }),
    ).rejects.toMatchObject({ code: 'permission-denied' });

    await service.attachSignedReferral(ANON_CALLER, { token: TOKEN, alunoId, fichaAssinada: signedPdf });
    expect((await firestore.doc(`orgs/${ORG_ID}/fichas/${alunoId}`).get()).data()?.fichaAssinada).toMatchObject({
      nomeArquivo: 'ficha-demo.pdf',
      anexadaEm: FIXED_NOW.toISOString(),
    });

    await firestore.doc(`orgs/${ORG_ID}/alunos/${alunoId}`).update({ isNew: false });
    await expect(
      service.attachSignedReferral(ANON_CALLER, { token: TOKEN, alunoId, fichaAssinada: signedPdf }),
    ).rejects.toMatchObject({ code: 'failed-precondition' });
  });
});

describe('deleteStudentRecord', () => {
  it('requires the manager profile and deletes nested records', async () => {
    await firestore.doc(`orgs/${ORG_ID}/usuarios/uid-recepcao-demo`).set({
      nome: 'Recepção Demo',
      papel: 'recepcionista',
    });
    await expect(
      service.deleteStudentRecord({ uid: 'uid-recepcao-demo', signInProvider: 'password' }, 'aluno-demo'),
    ).rejects.toMatchObject({ code: 'permission-denied' });

    await firestore.doc(`orgs/${ORG_ID}/usuarios/uid-gestora-demo`).set({
      nome: 'Gestora Demo',
      papel: 'gestora',
    });
    const alunoRef = firestore.doc(`orgs/${ORG_ID}/alunos/aluno-demo`);
    await alunoRef.set({ nome: 'Aluna Demo', profissionalIds: [] });
    await alunoRef.collection('frequencia').doc('freq-1').set({ alunoId: 'aluno-demo' });
    await alunoRef.collection('historico').doc('hist-1').set({ alunoId: 'aluno-demo' });
    await firestore.doc(`orgs/${ORG_ID}/fichas/aluno-demo`).set({ alunoId: 'aluno-demo' });

    await service.deleteStudentRecord({ uid: 'uid-gestora-demo', signInProvider: 'password' }, 'aluno-demo');

    expect((await alunoRef.get()).exists).toBe(false);
    expect((await alunoRef.collection('frequencia').get()).empty).toBe(true);
    expect((await alunoRef.collection('historico').get()).empty).toBe(true);
    expect((await firestore.doc(`orgs/${ORG_ID}/fichas/aluno-demo`).get()).exists).toBe(false);
  });
});

describe('erros do serviço do portal', () => {
  it('não devolve mensagens internas do Firestore ao cliente', () => {
    const mapped = mapPortalServiceError(new Error('project-secret-path/token-document'));
    const mappedInternal = mapPortalServiceError(
      new PortalServiceError('internal', 'internal Firestore details'),
    );

    expect(mapped.code).toBe('internal');
    expect(mapped.message).toBe(PORTAL_INTERNAL_ERROR_MESSAGE);
    expect(mapped.message).not.toContain('project-secret-path');
    expect(mappedInternal.message).toBe(PORTAL_INTERNAL_ERROR_MESSAGE);
    expect(mappedInternal.message).not.toContain('Firestore details');
  });
});
