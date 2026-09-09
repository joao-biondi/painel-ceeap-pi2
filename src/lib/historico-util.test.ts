import { describe, expect, it } from 'vitest';
import type { Aluno } from '../types/dominio';
import { resumirAlteracoes } from './historico-util';

const criarAluno = (over: Partial<Aluno> = {}): Aluno => ({
  id: 'a1',
  criadoEm: '2026-01-01T00:00:00.000Z',
  arquivadoEm: null,
  nome: 'CRIANÇA',
  instituicaoId: 'i1',
  necessidadeFono: false,
  necessidadePsi: true,
  necessidadeMulti: false,
  statusFono: null,
  statusPsi: 'ESPERA',
  statusMulti: null,
  profissionalIds: [],
  observacoes: '',
  isNew: false,
  enviadoPor: null,
  prioridade: null,
  motivoPrioridade: null,
  motivoArquivamento: null,
  ficha: null,
  fichaAssinada: null,
  diasFono: [],
  diasPsi: [],
  diasMulti: [],
  ...over,
});

const contexto = {
  nomeInstituicaoPorId: new Map<string, string>([['i1', 'EMEI Sol']]),
  nomeProfissionalPorId: new Map<string, string>([['p1', 'Ana']]),
};

describe('resumirAlteracoes', () => {
  it('retorna vazio sem estado anterior', () => {
    expect(resumirAlteracoes(undefined, { nome: 'X' }, contexto)).toBe('');
  });

  it('retorna vazio quando nada relevante mudou', () => {
    const aluno = criarAluno();
    expect(resumirAlteracoes(aluno, {}, contexto)).toBe('');
  });

  it('descreve mudança de status por área', () => {
    const aluno = criarAluno({ statusPsi: 'ESPERA' });
    expect(resumirAlteracoes(aluno, { statusPsi: 'ATENDIMENTO' }, contexto)).toBe(
      'Psicologia mudou de Fila de espera para Em atendimento',
    );
  });

  it('descreve profissional adicionado pelo nome', () => {
    const aluno = criarAluno({ profissionalIds: [] });
    expect(resumirAlteracoes(aluno, { profissionalIds: ['p1'] }, contexto)).toBe('Profissional adicionada: Ana');
  });

  it('registra anexo da ficha assinada', () => {
    const aluno = criarAluno({ fichaAssinada: null });
    const resumo = resumirAlteracoes(
      aluno,
      { fichaAssinada: { nomeArquivo: 'f.pdf', dataUrl: 'data:...', anexadaEm: '2026-07-20' } },
      contexto,
    );
    expect(resumo).toBe('Ficha de encaminhamento assinada anexada');
  });

  it('registra o aceite do encaminhamento', () => {
    const aluno = criarAluno({ isNew: true });
    expect(resumirAlteracoes(aluno, { isNew: false }, contexto)).toContain('Encaminhamento aceito');
  });

  it('registra alteração de agenda pelo nome do profissional', () => {
    const aluno = criarAluno({ agendaPorProfissional: { p1: { dias: [], hora: '', tipo: 'ATENDIMENTO' } } });
    const resumo = resumirAlteracoes(
      aluno,
      { agendaPorProfissional: { p1: { dias: [5], hora: '14:00', tipo: 'ATENDIMENTO' } } },
      contexto,
    );
    expect(resumo).toBe('Agenda de Ana atualizada (dias e horário)');
  });

  it('registra alteração de telefone sem expor o número', () => {
    const aluno = criarAluno({ telefone: '' });
    expect(resumirAlteracoes(aluno, { telefone: '45999998888' }, contexto)).toBe('Telefone de contato atualizado');
  });
});
