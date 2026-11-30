import { doc, setDoc } from 'firebase/firestore';
import type { RulesTestEnvironment } from '@firebase/rules-unit-testing';

export const PROJECT_ID = 'demo-ceeap-pi2';
export const ORG_ID = 'ceeap-santa-helena';

export const TEST_UIDS = {
  manager: 'uid-gestora-demo',
  receptionist: 'uid-recepcao-demo',
  fono: 'uid-prof-fono-demo',
  psychology: 'uid-prof-psico-demo',
  anonymous: 'uid-escola-demo',
} as const;

export const IDS = {
  fonoStudent: 'aluno-fono-demo',
  psychologyStudent: 'aluno-psico-demo',
  fonoFrequency: 'freq-demo-fono',
  psychologyFrequency: 'freq-demo-psico',
  fonoHistory: 'hist-demo-fono',
  psychologyHistory: 'hist-demo-psico',
} as const;

export function staffFirestore(environment: RulesTestEnvironment, uid: string) {
  return environment.authenticatedContext(uid, {
    firebase: { sign_in_provider: 'password' },
  }).firestore();
}

export async function seedSecurityTestData(environment: RulesTestEnvironment): Promise<void> {
  await environment.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    const commonStudent = {
      instituicaoId: 'escola-demo',
      necessidadeFono: false,
      necessidadePsi: false,
      necessidadeMulti: false,
      statusFono: null,
      statusPsi: null,
      statusMulti: null,
      profissionalIds: [],
      isNew: false,
      arquivadoEm: null,
      diasFono: [],
      diasPsi: [],
      diasMulti: [],
      agendaPorProfissional: {
        'prof-fono-demo': { dias: [2], hora: '09:00', tipo: 'ATENDIMENTO' },
        'prof-psico-demo': { dias: [4], hora: '10:00', tipo: 'ATENDIMENTO' },
      },
    };
    const docs = [
      ['usuarios', TEST_UIDS.manager, { nome: 'Gestora Demo', papel: 'gestora', profissionalId: null }],
      ['usuarios', TEST_UIDS.receptionist, { nome: 'Recepção Demo', papel: 'recepcionista', profissionalId: null }],
      ['usuarios', TEST_UIDS.fono, { nome: 'Profissional Fono Demo', papel: 'profissional', profissionalId: 'prof-fono-demo' }],
      ['usuarios', TEST_UIDS.psychology, { nome: 'Profissional Psico Demo', papel: 'profissional', profissionalId: 'prof-psico-demo' }],
      ['profissionais', 'prof-fono-demo', { nome: 'Fono Demo', especialidade: 'FONO', arquivadoEm: null }],
      ['profissionais', 'prof-psico-demo', { nome: 'Psico Demo', especialidade: 'PSI', arquivadoEm: null }],
      ['alunos', IDS.fonoStudent, {
        ...commonStudent,
        nome: 'Aluna Fono Demo',
        necessidadeFono: true,
        statusFono: 'ATENDIMENTO',
        profissionalIds: ['prof-fono-demo'],
      }],
      ['alunos', IDS.psychologyStudent, {
        ...commonStudent,
        nome: 'Aluno Psico Demo',
        necessidadePsi: true,
        statusPsi: 'ATENDIMENTO',
        profissionalIds: ['prof-psico-demo'],
      }],
      ['fichas', IDS.fonoStudent, {
        alunoId: IDS.fonoStudent,
        ficha: { cgm: 'DEMO-001', sintese: 'Fixture sintético.' },
        observacoes: 'Observação fictícia.',
        fichaAssinada: null,
        prioridade: null,
        telefone: null,
        portalTokenHash: null,
      }],
      ['fichas', IDS.psychologyStudent, {
        alunoId: IDS.psychologyStudent,
        ficha: { cgm: 'DEMO-002', sintese: 'Outro fixture sintético.' },
        observacoes: 'Outra observação fictícia.',
        fichaAssinada: null,
        prioridade: null,
        telefone: null,
        portalTokenHash: null,
      }],
      ['tokens', 'token-demo-fono', { instituicaoId: 'escola-demo', professores: ['Professor Demo'] }],
      ['frequencia', 'freq-legada-demo', { orgId: ORG_ID, alunoId: IDS.fonoStudent, presente: true }],
      ['historico', 'hist-legado-demo', { alunoId: IDS.psychologyStudent, autorUid: TEST_UIDS.psychology }],
    ] as const;

    await Promise.all(docs.map(([collection, id, data]) =>
      setDoc(doc(db, 'orgs', ORG_ID, collection, id), data),
    ));

    await Promise.all([
      setDoc(doc(db, 'orgs', ORG_ID, 'alunos', IDS.fonoStudent, 'frequencia', IDS.fonoFrequency), {
        scope: 'student-frequency',
        orgId: ORG_ID,
        alunoId: IDS.fonoStudent,
        data: '2026-11-28',
        presente: true,
        motivoAusencia: null,
        eventoStatus: null,
        atividade: null,
        profissionalId: 'prof-fono-demo',
        observacao: '',
        criadoEm: '2026-11-28T12:00:00.000Z',
        arquivadoEm: null,
      }),
      setDoc(doc(db, 'orgs', ORG_ID, 'alunos', IDS.psychologyStudent, 'frequencia', IDS.psychologyFrequency), {
        scope: 'student-frequency',
        orgId: ORG_ID,
        alunoId: IDS.psychologyStudent,
        data: '2026-11-28',
        presente: true,
        motivoAusencia: null,
        eventoStatus: null,
        atividade: null,
        profissionalId: 'prof-psico-demo',
        observacao: '',
        criadoEm: '2026-11-28T12:00:00.000Z',
        arquivadoEm: null,
      }),
      setDoc(doc(db, 'orgs', ORG_ID, 'alunos', IDS.fonoStudent, 'historico', IDS.fonoHistory), {
        alunoId: IDS.fonoStudent,
        autorUid: TEST_UIDS.fono,
        autorNome: 'Profissional Fono Demo',
        resumo: 'Evento sintético.',
        criadoEm: '2026-11-28T12:00:00.000Z',
      }),
      setDoc(doc(db, 'orgs', ORG_ID, 'alunos', IDS.psychologyStudent, 'historico', IDS.psychologyHistory), {
        alunoId: IDS.psychologyStudent,
        autorUid: TEST_UIDS.psychology,
        autorNome: 'Profissional Psico Demo',
        resumo: 'Outro evento sintético.',
        criadoEm: '2026-11-28T12:00:00.000Z',
      }),
    ]);
  });
}
