import type { AgendaProfissional, Aluno, Instituicao, Necessidade, StatusAluno } from '../types/dominio';

export const agendaDoProfissional = (aluno: Aluno, profId: string): AgendaProfissional =>
  aluno.agendaPorProfissional?.[profId] ?? { dias: [], hora: '', tipo: 'ATENDIMENTO' };

export const ROTULO_STATUS: Record<StatusAluno, string> = {
  ESPERA: 'Fila de espera',
  ATENDIMENTO: 'Em atendimento',
  CONCLUIDO: 'Concluído',
};

export const ROTULO_AREA: Record<Necessidade, string> = {
  FONO: 'Fono',
  PSI: 'Psico',
  MULTI: 'Multi',
};

const LIGACOES = new Set(['da', 'de', 'di', 'do', 'du', 'das', 'dos', 'e']);

const SIGLAS = new Set(['CMEI', 'CEEAP', 'EMEF', 'EMEI', 'APAE', 'WISC', 'PR']);

const capitalizar = (palavra: string): string =>
  palavra.replace(/(^|['’\-])(\p{Ll})/gu, (_, separador: string, letra: string) =>
    separador + letra.toLocaleUpperCase('pt-BR'),
  );

export const normalizarNome = (nome: string): string =>
  nome
    .trim()
    .replace(/\s+/g, ' ')
    .split(' ')
    .map((palavra, indice) => {
      if (SIGLAS.has(palavra.toLocaleUpperCase('pt-BR'))) return palavra.toLocaleUpperCase('pt-BR');
      const minuscula = palavra.toLocaleLowerCase('pt-BR');
      if (indice > 0 && LIGACOES.has(minuscula)) return minuscula;
      return capitalizar(minuscula);
    })
    .join(' ');

export const ordenarPorNome = <T extends { nome: string }>(lista: T[]): T[] =>
  [...lista].sort((a, b) => a.nome.localeCompare(b.nome));

export const ordenarAlunosNovosPrimeiro = (lista: Aluno[]): Aluno[] =>
  [...lista].sort((a, b) => {
    if (a.isNew !== b.isNew) return a.isNew ? -1 : 1;
    return a.nome.localeCompare(b.nome);
  });

export interface StatusPorArea {
  area: Necessidade;
  status: StatusAluno;
}

export interface DiasPorArea {
  area: Necessidade;
  dias: Aluno['diasFono'];
}

export const listarDiasEmAtendimento = (aluno: Aluno): DiasPorArea[] => {
  const lista: DiasPorArea[] = [];
  if (aluno.necessidadeFono && aluno.statusFono === 'ATENDIMENTO') lista.push({ area: 'FONO', dias: aluno.diasFono });
  if (aluno.necessidadePsi && aluno.statusPsi === 'ATENDIMENTO') lista.push({ area: 'PSI', dias: aluno.diasPsi });
  if (aluno.necessidadeMulti && aluno.statusMulti === 'ATENDIMENTO') lista.push({ area: 'MULTI', dias: aluno.diasMulti });
  return lista;
};

export const listarStatusPorArea = (aluno: Aluno): StatusPorArea[] => {
  const lista: StatusPorArea[] = [];
  if (aluno.necessidadeFono && aluno.statusFono) lista.push({ area: 'FONO', status: aluno.statusFono });
  if (aluno.necessidadePsi && aluno.statusPsi) lista.push({ area: 'PSI', status: aluno.statusPsi });
  if (aluno.necessidadeMulti && aluno.statusMulti) lista.push({ area: 'MULTI', status: aluno.statusMulti });
  return lista;
};

export const formatarEstadoAgrupado = (aluno: Aluno): string => {
  const porStatus = new Map<StatusAluno, Necessidade[]>();
  listarStatusPorArea(aluno).forEach(({ area, status }) => {
    const areas = porStatus.get(status) ?? [];
    porStatus.set(status, [...areas, area]);
  });
  return (
    [...porStatus.entries()]
      .map(([status, areas]) => `${areas.map((a) => ROTULO_AREA[a]).join(' e ')}: ${ROTULO_STATUS[status]}`)
      .join(' / ') || '-'
  );
};

export const alunoEstaAtivo = (aluno: Aluno): boolean =>
  listarStatusPorArea(aluno).some(({ status }) => status !== 'CONCLUIDO');

export const formatarAreas = (aluno: Aluno): string => {
  const areas: string[] = [];
  if (aluno.necessidadeFono) areas.push('Fono');
  if (aluno.necessidadePsi) areas.push('Psico');
  if (aluno.necessidadeMulti) areas.push('Multi');
  return areas.join(', ') || '-';
};

export const temNecessidade = (aluno: Pick<Aluno, 'necessidadeFono' | 'necessidadePsi' | 'necessidadeMulti'>): boolean =>
  aluno.necessidadeFono || aluno.necessidadePsi || aluno.necessidadeMulti;

export const ajustarStatusPorNecessidade = (aluno: {
  necessidadeFono: boolean;
  necessidadePsi: boolean;
  necessidadeMulti: boolean;
  statusFono: StatusAluno | null;
  statusPsi: StatusAluno | null;
  statusMulti: StatusAluno | null;
}): Pick<Aluno, 'statusFono' | 'statusPsi' | 'statusMulti'> => ({
  statusFono: aluno.necessidadeFono ? (aluno.statusFono ?? 'ESPERA') : null,
  statusPsi: aluno.necessidadePsi ? (aluno.statusPsi ?? 'ESPERA') : null,
  statusMulti: aluno.necessidadeMulti ? (aluno.statusMulti ?? 'ESPERA') : null,
});

export interface EstatisticasGerais {
  total: number;
  totalCMEI: number;
  totalEscola: number;
  totalFono: number;
  totalPsi: number;
  totalMulti: number;
}

export const calcularEstatisticas = (
  alunos: Aluno[],
  instituicoes: Instituicao[],
): EstatisticasGerais => {
  const ativos = alunos.filter(alunoEstaAtivo);
  const tipoPorId = new Map(instituicoes.map((i) => [i.id, i.tipo]));

  let totalCMEI = 0;
  let totalEscola = 0;
  let totalFono = 0;
  let totalPsi = 0;
  let totalMulti = 0;

  ativos.forEach((aluno) => {
    const tipo = tipoPorId.get(aluno.instituicaoId);
    if (tipo === 'CMEI') totalCMEI++;
    if (tipo === 'ESCOLA') totalEscola++;
    if (aluno.necessidadeFono && aluno.statusFono !== 'CONCLUIDO') totalFono++;
    if (aluno.necessidadePsi && aluno.statusPsi !== 'CONCLUIDO') totalPsi++;
    if (aluno.necessidadeMulti && aluno.statusMulti !== 'CONCLUIDO') totalMulti++;
  });

  return { total: totalCMEI + totalEscola, totalCMEI, totalEscola, totalFono, totalPsi, totalMulti };
};

export interface InstituicaoComContagem extends Instituicao {
  contagemFono: number;
  contagemPsi: number;
  contagemMulti: number;
  contagemTotal: number;
}

export const contarPorInstituicao = (
  instituicoes: Instituicao[],
  alunos: Aluno[],
): InstituicaoComContagem[] =>
  instituicoes.map((inst) => {
    const alunosAtivos = alunos.filter(
      (a) => a.instituicaoId === inst.id && alunoEstaAtivo(a),
    );
    return {
      ...inst,
      contagemFono: alunosAtivos.filter((a) => a.necessidadeFono && a.statusFono !== 'CONCLUIDO').length,
      contagemPsi: alunosAtivos.filter((a) => a.necessidadePsi && a.statusPsi !== 'CONCLUIDO').length,
      contagemMulti: alunosAtivos.filter((a) => a.necessidadeMulti && a.statusMulti !== 'CONCLUIDO').length,
      contagemTotal: alunosAtivos.length,
    };
  });
