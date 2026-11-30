import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  collection,
  collectionGroup,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  IDS,
  ORG_ID,
  PROJECT_ID,
  seedSecurityTestData,
  staffFirestore,
  TEST_UIDS,
} from './firestore-test-data';

let environment: RulesTestEnvironment;

const ref = (db: ReturnType<typeof staffFirestore>, collectionName: string, id: string) =>
  doc(db, 'orgs', ORG_ID, collectionName, id);

beforeAll(async () => {
  environment = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules: readFileSync(resolve(process.cwd(), 'firestore.rules'), 'utf8'),
    },
  });
});

beforeEach(async () => {
  await environment.clearFirestore();
  await seedSecurityTestData(environment);
});

afterAll(async () => {
  await environment.cleanup();
});

describe('regras Firestore por papel e aluno', () => {
  it('nega criação direta de aluno por sessão anônima do portal', async () => {
    const db = environment.authenticatedContext(TEST_UIDS.anonymous, {
      firebase: { sign_in_provider: 'anonymous' },
    }).firestore();

    await assertFails(setDoc(ref(db, 'alunos', 'aluno-sem-token'), {
      nome: 'Encaminhamento sem token',
      instituicaoId: 'escola-demo',
      profissionalIds: [],
      isNew: true,
      arquivadoEm: null,
    }));
    await assertFails(getDoc(ref(db, 'fichas', IDS.fonoStudent)));
    await assertFails(updateDoc(ref(db, 'alunos', IDS.fonoStudent), { nome: 'Alteração anônima' }));
  });

  it('permite à recepção ler alunos operacionais e frequência, mas nega fichas e histórico', async () => {
    const db = staffFirestore(environment, TEST_UIDS.receptionist);
    const aluno = doc(db, 'orgs', ORG_ID, 'alunos', IDS.fonoStudent);

    await assertSucceeds(getDoc(aluno));
    await assertSucceeds(getDocs(collection(db, 'orgs', ORG_ID, 'alunos')));
    await assertSucceeds(getDoc(doc(aluno, 'frequencia', IDS.fonoFrequency)));
    await assertSucceeds(getDocs(collection(aluno, 'frequencia')));
    await assertFails(getDocs(query(
      collectionGroup(db, 'frequencia'),
      where('scope', '==', 'student-frequency'),
      where('orgId', '==', ORG_ID),
    )));
    await assertFails(getDocs(collectionGroup(db, 'frequencia')));
    await assertFails(getDocs(query(
      collectionGroup(db, 'frequencia'),
      where('scope', '==', 'student-frequency'),
    )));
    await assertFails(getDoc(ref(db, 'fichas', IDS.fonoStudent)));
    await assertFails(getDoc(doc(aluno, 'historico', IDS.fonoHistory)));
    await assertFails(getDoc(ref(db, 'historico', 'hist-legado-demo')));
    await assertFails(getDoc(ref(db, 'frequencia', 'freq-legada-demo')));
    await assertFails(updateDoc(aluno, { nome: 'Nome alterado pela recepção' }));
    await assertFails(setDoc(ref(db, 'alunos', 'aluno-criado-pela-recepcao'), {
      nome: 'Aluno inválido',
      instituicaoId: 'escola-demo',
      profissionalIds: [],
    }));
  });

  it('permite à recepção lançar frequência vinculada ao aluno, sem mudar a identidade do registro', async () => {
    const db = staffFirestore(environment, TEST_UIDS.receptionist);
    const aluno = doc(db, 'orgs', ORG_ID, 'alunos', IDS.fonoStudent);
    const novaFrequencia = doc(aluno, 'frequencia', 'freq-nova-recepcao');

    await assertSucceeds(setDoc(novaFrequencia, {
      scope: 'student-frequency',
      orgId: ORG_ID,
      alunoId: IDS.fonoStudent,
      data: '2026-11-29',
      presente: false,
      motivoAusencia: 'FALTA',
      eventoStatus: null,
      atividade: null,
      profissionalId: 'prof-fono-demo',
      observacao: '',
      criadoEm: '2026-11-29T12:00:00.000Z',
      arquivadoEm: null,
    }));
    await assertSucceeds(updateDoc(
      doc(aluno, 'frequencia', IDS.fonoFrequency),
      { arquivadoEm: '2026-11-29T12:00:00.000Z' },
    ));
    await assertSucceeds(setDoc(doc(aluno, 'frequencia', 'freq-sem-profissional'), {
      scope: 'student-frequency',
      orgId: ORG_ID,
      alunoId: IDS.fonoStudent,
      data: '2026-11-29',
      presente: true,
      motivoAusencia: null,
      eventoStatus: null,
      atividade: null,
      profissionalId: null,
      observacao: '',
      criadoEm: '2026-11-29T12:00:00.000Z',
      arquivadoEm: null,
    }));
    await assertFails(setDoc(doc(aluno, 'frequencia', 'freq-aluno-divergente'), {
      scope: 'student-frequency',
      orgId: ORG_ID,
      alunoId: IDS.psychologyStudent,
      data: '2026-11-29',
      presente: true,
      motivoAusencia: null,
      eventoStatus: null,
      atividade: null,
      profissionalId: 'prof-fono-demo',
      observacao: '',
      criadoEm: '2026-11-29T12:00:00.000Z',
      arquivadoEm: null,
    }));
    await assertFails(setDoc(doc(aluno, 'frequencia', 'freq-profissional-nao-vinculado'), {
      scope: 'student-frequency',
      orgId: ORG_ID,
      alunoId: IDS.fonoStudent,
      data: '2026-11-29',
      presente: true,
      motivoAusencia: null,
      eventoStatus: null,
      atividade: null,
      profissionalId: 'prof-psico-demo',
      observacao: '',
      criadoEm: '2026-11-29T12:00:00.000Z',
      arquivadoEm: null,
    }));
  });

  it('limita a profissional a alunos, fichas, frequência e histórico vinculados', async () => {
    const db = staffFirestore(environment, TEST_UIDS.fono);
    const alunoFono = doc(db, 'orgs', ORG_ID, 'alunos', IDS.fonoStudent);
    const alunoPsico = doc(db, 'orgs', ORG_ID, 'alunos', IDS.psychologyStudent);

    await assertSucceeds(getDoc(alunoFono));
    await assertSucceeds(getDoc(ref(db, 'fichas', IDS.fonoStudent)));
    await assertSucceeds(getDoc(doc(alunoFono, 'frequencia', IDS.fonoFrequency)));
    await assertSucceeds(updateDoc(
      doc(alunoFono, 'frequencia', IDS.fonoFrequency),
      { presente: false },
    ));
    await assertFails(updateDoc(
      doc(alunoFono, 'frequencia', IDS.fonoFrequency),
      { profissionalId: 'prof-psico-demo' },
    ));
    await assertSucceeds(setDoc(doc(alunoFono, 'frequencia', 'freq-nova-fono'), {
      scope: 'student-frequency',
      orgId: ORG_ID,
      alunoId: IDS.fonoStudent,
      data: '2026-11-29',
      presente: true,
      motivoAusencia: null,
      eventoStatus: null,
      atividade: null,
      profissionalId: 'prof-fono-demo',
      observacao: '',
      criadoEm: '2026-11-29T12:00:00.000Z',
      arquivadoEm: null,
    }));
    await assertSucceeds(getDoc(doc(alunoFono, 'historico', IDS.fonoHistory)));
    await assertFails(getDoc(alunoPsico));
    await assertFails(getDoc(ref(db, 'fichas', IDS.psychologyStudent)));
    await assertFails(getDocs(collection(db, 'orgs', ORG_ID, 'fichas')));
    await assertFails(getDoc(doc(alunoPsico, 'frequencia', IDS.psychologyFrequency)));
    await assertFails(getDoc(doc(alunoPsico, 'historico', IDS.psychologyHistory)));
    await assertFails(getDoc(ref(db, 'historico', 'hist-legado-demo')));
    await assertFails(getDocs(query(
      collectionGroup(db, 'frequencia'),
      where('scope', '==', 'student-frequency'),
      where('orgId', '==', ORG_ID),
    )));

    const vinculados = query(
      collection(db, 'orgs', ORG_ID, 'alunos'),
      where('profissionalIds', 'array-contains', 'prof-fono-demo'),
    );
    const resultado = await assertSucceeds(getDocs(vinculados));
    expect(resultado.docs.map((snapshot) => snapshot.id)).toEqual([IDS.fonoStudent]);
  });

  it('permite à gestora ler fichas e histórico de qualquer aluno', async () => {
    const manager = staffFirestore(environment, TEST_UIDS.manager);

    await assertSucceeds(getDoc(ref(manager, 'fichas', IDS.fonoStudent)));
    await assertSucceeds(updateDoc(ref(manager, 'alunos', IDS.fonoStudent), {
      nome: 'Nome atualizado pela gestão',
    }));
    await assertSucceeds(updateDoc(ref(manager, 'fichas', IDS.fonoStudent), {
      telefone: '000000000',
    }));
    await assertSucceeds(getDocs(collection(
      doc(manager, 'orgs', ORG_ID, 'alunos', IDS.fonoStudent),
      'frequencia',
    )));
    await assertFails(getDocs(query(
      collectionGroup(manager, 'frequencia'),
      where('scope', '==', 'student-frequency'),
      where('orgId', '==', ORG_ID),
    )));
    await assertSucceeds(getDoc(doc(
      manager,
      'orgs', ORG_ID, 'alunos', IDS.psychologyStudent, 'historico', IDS.psychologyHistory,
    )));
    await assertSucceeds(setDoc(doc(
      manager,
      'orgs', ORG_ID, 'alunos', IDS.psychologyStudent, 'historico', 'hist-novo-gestora',
    ), {
      alunoId: IDS.psychologyStudent,
      autorUid: TEST_UIDS.manager,
      autorNome: 'Gestora Demo',
      resumo: 'Alteração de gestão.',
      criadoEm: '2026-11-28T13:00:00.000Z',
      arquivadoEm: null,
    }));
  });

  it('permite à profissional alterar apenas o status da própria área e a própria agenda', async () => {
    const db = staffFirestore(environment, TEST_UIDS.fono);
    const aluno = ref(db, 'alunos', IDS.fonoStudent);

    await assertSucceeds(updateDoc(aluno, { statusFono: 'CONCLUIDO' }));
    await assertSucceeds(updateDoc(aluno, {
      'agendaPorProfissional.prof-fono-demo.hora': '11:00',
    }));
    await assertFails(updateDoc(aluno, { statusPsi: 'CONCLUIDO' }));
    await assertFails(updateDoc(aluno, { profissionalIds: ['prof-fono-demo', 'prof-psico-demo'] }));
    await assertFails(updateDoc(aluno, { nome: 'Identidade alterada' }));
    await assertFails(updateDoc(aluno, {
      'agendaPorProfissional.prof-psico-demo.hora': '12:00',
    }));
  });

  it('permite observações clínicas na ficha vinculada, mas protege os demais campos privados', async () => {
    const db = staffFirestore(environment, TEST_UIDS.fono);
    const ficha = ref(db, 'fichas', IDS.fonoStudent);

    await assertSucceeds(updateDoc(ficha, { observacoes: 'Observação clínica atualizada.' }));
    await assertFails(updateDoc(ficha, { telefone: '999999999' }));
    await assertFails(updateDoc(ficha, { ficha: { cgm: 'ALTERADO' } }));
    await assertFails(updateDoc(ficha, { fichaAssinada: { nomeArquivo: 'outro.pdf' } }));
  });

  it('permite histórico novo apenas para aluno autorizado e com autor autenticado', async () => {
    const fono = staffFirestore(environment, TEST_UIDS.fono);
    const fonoHistory = doc(
      fono,
      'orgs', ORG_ID, 'alunos', IDS.fonoStudent, 'historico', 'hist-novo-fono',
    );

    await assertSucceeds(setDoc(fonoHistory, {
      alunoId: IDS.fonoStudent,
      autorUid: TEST_UIDS.fono,
      autorNome: 'Profissional Fono Demo',
      resumo: 'Atualização permitida.',
      criadoEm: '2026-11-28T13:00:00.000Z',
      arquivadoEm: null,
    }));
    await assertFails(setDoc(doc(
      fono,
      'orgs', ORG_ID, 'alunos', IDS.fonoStudent, 'historico', 'hist-autor-divergente',
    ), {
      alunoId: IDS.fonoStudent,
      autorUid: TEST_UIDS.manager,
      autorNome: 'Gestora Demo',
      resumo: 'Autor forjado.',
      criadoEm: '2026-11-28T13:00:00.000Z',
      arquivadoEm: null,
    }));
    await assertFails(updateDoc(doc(
      fono,
      'orgs', ORG_ID, 'alunos', IDS.fonoStudent, 'historico', IDS.fonoHistory,
    ), { resumo: 'Histórico imutável.' }));
    await assertFails(setDoc(doc(
      fono,
      'orgs', ORG_ID, 'alunos', IDS.psychologyStudent, 'historico', 'hist-aluno-alheio',
    ), {
      alunoId: IDS.psychologyStudent,
      autorUid: TEST_UIDS.fono,
      autorNome: 'Profissional Fono Demo',
      resumo: 'Tentativa em aluno alheio.',
    }));
  });

  it('permite à gestora listar e gerenciar usuários; outros usuários só leem o próprio perfil', async () => {
    const manager = staffFirestore(environment, TEST_UIDS.manager);
    const receptionist = staffFirestore(environment, TEST_UIDS.receptionist);
    const profiles = collection(manager, 'orgs', ORG_ID, 'usuarios');

    const allProfiles = await assertSucceeds(getDocs(profiles));
    expect(allProfiles.size).toBe(4);
    await assertSucceeds(updateDoc(ref(manager, 'usuarios', TEST_UIDS.receptionist), {
      nome: 'Recepção Atualizada',
    }));
    await assertSucceeds(getDoc(ref(receptionist, 'usuarios', TEST_UIDS.receptionist)));
    await assertFails(getDocs(collection(receptionist, 'orgs', ORG_ID, 'usuarios')));
    await assertFails(getDoc(ref(receptionist, 'usuarios', TEST_UIDS.manager)));
    await assertFails(updateDoc(ref(receptionist, 'usuarios', TEST_UIDS.receptionist), {
      papel: 'gestora',
    }));
  });

  it('nega frequência marcada fora do caminho alunos/{alunoId}/frequencia', async () => {
    await environment.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(
        context.firestore(),
        'orgs', ORG_ID, 'outro-caminho', 'registro-demo', 'frequencia', 'freq-inesperada',
      ), {
        scope: 'student-frequency',
        orgId: ORG_ID,
        alunoId: IDS.fonoStudent,
        data: '2026-11-29',
        presente: true,
        profissionalId: 'prof-fono-demo',
        observacao: 'Frequência de caminho inesperado.',
        criadoEm: '2026-11-29T12:00:00.000Z',
        arquivadoEm: null,
      });
    });

    const reception = staffFirestore(environment, TEST_UIDS.receptionist);
    const caminhoInesperado = doc(
      reception,
      'orgs', ORG_ID, 'outro-caminho', 'registro-demo', 'frequencia', 'freq-inesperada',
    );
    await assertFails(getDoc(caminhoInesperado));
    await assertFails(getDocs(query(
      collectionGroup(reception, 'frequencia'),
      where('scope', '==', 'student-frequency'),
      where('orgId', '==', ORG_ID),
    )));
  });
});
