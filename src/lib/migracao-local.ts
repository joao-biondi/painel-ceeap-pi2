import type { Aluno, StatusAluno } from '../types/dominio';

interface AlunoFormatoAntigo extends Partial<Aluno> {
  status?: StatusAluno;
  profissionalId?: string | null;
  diasAtendimento?: Aluno['diasFono'];
}

export function migrarAlunosLocais(): void {
  const chave = 'ceeap_alunos';
  let brutos: AlunoFormatoAntigo[];
  try {
    const texto = localStorage.getItem(chave);
    if (!texto) return;
    brutos = JSON.parse(texto) as AlunoFormatoAntigo[];
  } catch {
    return;
  }

  const precisaMigrar = brutos.some(
    (a) =>
      (a.status !== undefined && a.statusFono === undefined) ||
      a.profissionalIds === undefined ||
      a.motivoArquivamento === undefined ||
      a.ficha === undefined ||
      a.fichaAssinada === undefined ||
      a.diasFono === undefined,
  );
  if (!precisaMigrar) return;

  const migrados = brutos.map((a) => {
    const { status, profissionalId, diasAtendimento, ...resto } = a;
    return {
      ...resto,
      statusFono: a.statusFono !== undefined ? a.statusFono : a.necessidadeFono ? (status ?? 'ESPERA') : null,
      statusPsi: a.statusPsi !== undefined ? a.statusPsi : a.necessidadePsi ? (status ?? 'ESPERA') : null,
      statusMulti: a.statusMulti !== undefined ? a.statusMulti : a.necessidadeMulti ? (status ?? 'ESPERA') : null,
      profissionalIds: a.profissionalIds ?? (profissionalId ? [profissionalId] : []),
      motivoArquivamento: a.motivoArquivamento ?? null,
      ficha: a.ficha ?? null,
      fichaAssinada: a.fichaAssinada ?? null,
      diasFono: a.diasFono ?? (a.statusFono === 'ATENDIMENTO' ? (diasAtendimento ?? []) : []),
      diasPsi: a.diasPsi ?? (a.statusPsi === 'ATENDIMENTO' ? (diasAtendimento ?? []) : []),
      diasMulti: a.diasMulti ?? (a.statusMulti === 'ATENDIMENTO' ? (diasAtendimento ?? []) : []),
    };
  });

  localStorage.setItem(chave, JSON.stringify(migrados));
}
