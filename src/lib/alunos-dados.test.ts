import { describe, expect, it } from 'vitest';
import type { Aluno } from '../types/dominio';
import { combinarDadosAluno, separarDadosAluno } from './alunos-dados';

const fichaVazia: NonNullable<Aluno['ficha']> = {
  cgm: '',
  dataNascimento: '',
  sexo: '',
  anoSerie: '',
  turma: '',
  periodo: '',
  mae: '',
  pai: '',
  endereco: '',
  telefone: '',
  dataEncaminhamento: '',
  sintese: '',
  pergunta1: '',
  pergunta2: '',
  pergunta3: '',
  pergunta4: '',
  pergunta5: '',
  respProfessor: '',
  respDiretor: '',
  respCoordenador: '',
  respPsicopedagogo: '',
};

function criarAluno(over: Partial<Aluno> = {}): Aluno {
  return {
    id: 'aluno-demo',
    criadoEm: '2026-11-28T12:00:00.000Z',
    arquivadoEm: null,
    nome: 'Aluna Demo',
    instituicaoId: 'escola-demo',
    necessidadeFono: true,
    necessidadePsi: false,
    necessidadeMulti: false,
    statusFono: 'ATENDIMENTO',
    statusPsi: null,
    statusMulti: null,
    profissionalIds: ['prof-fono-demo'],
    observacoes: 'Observação clínica fictícia.',
    isNew: false,
    enviadoPor: 'Professora Demo',
    prioridade: 'Alta',
    motivoPrioridade: 'Motivo fictício.',
    motivoArquivamento: 'Motivo de teste.',
    ficha: fichaVazia,
    fichaAssinada: {
      nomeArquivo: 'ficha-demo.pdf',
      dataUrl: 'data:application/pdf;base64,JVBERi0xLjQ=',
      anexadaEm: '2026-11-28T12:00:00.000Z',
    },
    diasFono: [2, 4],
    diasPsi: [],
    diasMulti: [],
    telefone: '(45) 99999-0000',
    portalTokenHash: null,
    agendaPorProfissional: {
      'prof-fono-demo': { dias: [2, 4], hora: '09:00', tipo: 'Atendimento' },
    },
    ...over,
  };
}

describe('separarDadosAluno', () => {
  it('move todos os campos privados para a ficha e mantém os operacionais', () => {
    const aluno = criarAluno();
    const resultado = separarDadosAluno(aluno);

    expect(resultado.operacional).toMatchObject({
      id: aluno.id,
      nome: aluno.nome,
      instituicaoId: aluno.instituicaoId,
      profissionalIds: aluno.profissionalIds,
      statusFono: aluno.statusFono,
      isNew: aluno.isNew,
      agendaPorProfissional: aluno.agendaPorProfissional,
    });
    expect(resultado.operacional).not.toHaveProperty('ficha');
    expect(resultado.operacional).not.toHaveProperty('fichaAssinada');
    expect(resultado.operacional).not.toHaveProperty('observacoes');
    expect(resultado.operacional).not.toHaveProperty('prioridade');
    expect(resultado.operacional).not.toHaveProperty('motivoPrioridade');
    expect(resultado.operacional).not.toHaveProperty('motivoArquivamento');
    expect(resultado.operacional).not.toHaveProperty('enviadoPor');
    expect(resultado.operacional).not.toHaveProperty('telefone');

    expect(resultado.ficha).toMatchObject({
      ficha: aluno.ficha,
      fichaAssinada: aluno.fichaAssinada,
      observacoes: aluno.observacoes,
      prioridade: aluno.prioridade,
      motivoPrioridade: aluno.motivoPrioridade,
      motivoArquivamento: aluno.motivoArquivamento,
      enviadoPor: aluno.enviadoPor,
      telefone: aluno.telefone,
    });
  });

  it('moves the portal token hash into the private ficha', () => {
    const aluno = { ...criarAluno(), portalTokenHash: 'hashed-demo-token' } as Aluno & {
      portalTokenHash: string;
    };
    const resultado = separarDadosAluno(aluno);

    expect(resultado.operacional).not.toHaveProperty('portalTokenHash');
    expect(resultado.ficha).toHaveProperty('portalTokenHash', 'hashed-demo-token');
  });
});

describe('combinarDadosAluno', () => {
  it('fills private fields safely when no ficha document exists', () => {
    const aluno = criarAluno();
    const operacional = separarDadosAluno(aluno).operacional as Parameters<typeof combinarDadosAluno>[0];
    const combinado = combinarDadosAluno(operacional);

    expect(combinado.ficha).toBeNull();
    expect(combinado.fichaAssinada).toBeNull();
    expect(combinado.observacoes).toBe('');
    expect(combinado.prioridade).toBeNull();
    expect(combinado.motivoPrioridade).toBeNull();
    expect(combinado.motivoArquivamento).toBeNull();
    expect(combinado.enviadoPor).toBeNull();
    expect(combinado.telefone).toBeNull();
    expect(combinado.portalTokenHash).toBeNull();
  });

  it('preserves ficha values while combining the student view', () => {
    const aluno = criarAluno();
    const { operacional, ficha } = separarDadosAluno(aluno);
    const combinado = combinarDadosAluno(
      operacional as Parameters<typeof combinarDadosAluno>[0],
      ficha,
    );

    expect(combinado).toEqual(aluno);
  });
});
