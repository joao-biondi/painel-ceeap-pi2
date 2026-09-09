import { describe, expect, it } from 'vitest';
import type { Aluno } from '../types/dominio';
import {
  ajustarStatusPorNecessidade,
  alunoEstaAtivo,
  formatarEstadoAgrupado,
  listarDiasEmAtendimento,
  listarStatusPorArea,
  normalizarNome,
  ordenarAlunosNovosPrimeiro,
  temNecessidade,
} from './alunos-util';

const criarAluno = (over: Partial<Aluno> = {}): Aluno => ({
  id: 'a1',
  criadoEm: '2026-01-01T00:00:00.000Z',
  arquivadoEm: null,
  nome: 'CRIANÇA',
  instituicaoId: 'i1',
  necessidadeFono: false,
  necessidadePsi: false,
  necessidadeMulti: false,
  statusFono: null,
  statusPsi: null,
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

describe('normalizarNome', () => {
  it('remove espaços extras e deixa só a primeira letra maiúscula', () => {
    expect(normalizarNome('  joão   da  silva ')).toBe('João da Silva');
  });
  it('corrige nome digitado em caixa alta', () => {
    expect(normalizarNome('SAMUEL STAUB')).toBe('Samuel Staub');
  });
  it('preserva siglas conhecidas', () => {
    expect(normalizarNome('cmei pequeno príncipe')).toBe('CMEI Pequeno Príncipe');
  });
  it('capitaliza depois de apóstrofo', () => {
    expect(normalizarNome("SEBASTIÃO D'ALESSANDRO")).toBe("Sebastião D'Alessandro");
  });
  it('capitaliza depois de hífen', () => {
    expect(normalizarNome('ANA-LUÍSA SOUZA-LIMA')).toBe('Ana-Luísa Souza-Lima');
  });
});

describe('temNecessidade', () => {
  it('true quando ao menos uma área está marcada', () => {
    expect(temNecessidade({ necessidadeFono: false, necessidadePsi: true, necessidadeMulti: false })).toBe(true);
  });
  it('false quando nenhuma', () => {
    expect(temNecessidade({ necessidadeFono: false, necessidadePsi: false, necessidadeMulti: false })).toBe(false);
  });
});

describe('ajustarStatusPorNecessidade', () => {
  it('coloca ESPERA nas áreas marcadas sem status e null nas desmarcadas', () => {
    const r = ajustarStatusPorNecessidade({
      necessidadeFono: false,
      necessidadePsi: true,
      necessidadeMulti: false,
      statusFono: 'ATENDIMENTO',
      statusPsi: null,
      statusMulti: null,
    });
    expect(r).toEqual({ statusFono: null, statusPsi: 'ESPERA', statusMulti: null });
  });
});

describe('listarStatusPorArea', () => {
  it('lista só as áreas necessárias com status', () => {
    const aluno = criarAluno({ necessidadePsi: true, statusPsi: 'ATENDIMENTO' });
    expect(listarStatusPorArea(aluno)).toEqual([{ area: 'PSI', status: 'ATENDIMENTO' }]);
  });
});

describe('listarDiasEmAtendimento', () => {
  it('retorna os dias apenas das áreas em atendimento', () => {
    const aluno = criarAluno({ necessidadePsi: true, statusPsi: 'ATENDIMENTO', diasPsi: [2, 4] });
    expect(listarDiasEmAtendimento(aluno)).toEqual([{ area: 'PSI', dias: [2, 4] }]);
  });
  it('ignora áreas fora de atendimento', () => {
    const aluno = criarAluno({ necessidadePsi: true, statusPsi: 'ESPERA', diasPsi: [2] });
    expect(listarDiasEmAtendimento(aluno)).toEqual([]);
  });
});

describe('alunoEstaAtivo', () => {
  it('false quando todas as áreas estão concluídas', () => {
    expect(alunoEstaAtivo(criarAluno({ necessidadePsi: true, statusPsi: 'CONCLUIDO' }))).toBe(false);
  });
  it('true quando alguma área não está concluída', () => {
    expect(alunoEstaAtivo(criarAluno({ necessidadePsi: true, statusPsi: 'ATENDIMENTO' }))).toBe(true);
  });
});

describe('formatarEstadoAgrupado', () => {
  it('agrupa áreas pelo mesmo status', () => {
    const aluno = criarAluno({
      necessidadeFono: true,
      statusFono: 'ATENDIMENTO',
      necessidadePsi: true,
      statusPsi: 'ATENDIMENTO',
    });
    expect(formatarEstadoAgrupado(aluno)).toBe('Fono e Psico: Em atendimento');
  });
});

describe('ordenarAlunosNovosPrimeiro', () => {
  it('coloca novos no topo e ordena o resto por nome', () => {
    const lista = [
      criarAluno({ id: 'b', nome: 'BRUNO', isNew: false }),
      criarAluno({ id: 'c', nome: 'CARLA', isNew: true }),
      criarAluno({ id: 'a', nome: 'ANA', isNew: false }),
    ];
    expect(ordenarAlunosNovosPrimeiro(lista).map((a) => a.id)).toEqual(['c', 'a', 'b']);
  });
});
