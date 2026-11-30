import type { Aluno, AlunoOperacional, FichaAluno } from '../types/dominio';

const CAMPOS_FICHA = new Set<keyof FichaAluno>([
  'observacoes',
  'enviadoPor',
  'prioridade',
  'motivoPrioridade',
  'motivoArquivamento',
  'ficha',
  'fichaAssinada',
  'telefone',
  'portalTokenHash',
]);

export interface DadosAlunoSeparados {
  operacional: Partial<AlunoOperacional>;
  ficha: Partial<FichaAluno>;
}

export function separarDadosAluno(dados: Partial<Aluno>): DadosAlunoSeparados {
  const operacional: Record<string, unknown> = {};
  const ficha: Record<string, unknown> = {};

  for (const [campo, valor] of Object.entries(dados)) {
    if (valor === undefined) continue;
    if (CAMPOS_FICHA.has(campo as keyof FichaAluno)) ficha[campo] = valor;
    else operacional[campo] = valor;
  }

  return {
    operacional: operacional as Partial<AlunoOperacional>,
    ficha: ficha as Partial<FichaAluno>,
  };
}

export function combinarDadosAluno(
  operacional: AlunoOperacional,
  ficha?: Partial<FichaAluno>,
): Aluno {
  return {
    ...operacional,
    observacoes: ficha?.observacoes ?? '',
    enviadoPor: ficha?.enviadoPor ?? null,
    prioridade: ficha?.prioridade ?? null,
    motivoPrioridade: ficha?.motivoPrioridade ?? null,
    motivoArquivamento: ficha?.motivoArquivamento ?? null,
    ficha: ficha?.ficha ?? null,
    fichaAssinada: ficha?.fichaAssinada ?? null,
    telefone: ficha?.telefone ?? ficha?.ficha?.telefone ?? null,
    portalTokenHash: ficha?.portalTokenHash ?? null,
  };
}
