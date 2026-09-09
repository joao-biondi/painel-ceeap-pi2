import type { EventoStatus, MotivoAusencia, RegistroFrequencia } from '../types/dominio';

export const ROTULO_MOTIVO_AUSENCIA: Record<MotivoAusencia, string> = {
  FALTA: 'Falta',
  FERIADO: 'Feriado',
  RECESSO: 'Recesso',
  NAO_ATENDEU: 'Não atendeu',
  ATESTADO: 'Atestado / Consulta',
  OUTROS: 'Outros (explicar na observação)',
};

export const ROTULO_EVENTO_STATUS: Record<EventoStatus, string> = {
  ALTA: 'Alta',
  ARQUIVAMENTO: 'Arquivamento',
  TRANSFERENCIA: 'Transferência',
};

export const dataDeHoje = (): string => {
  const agora = new Date();
  const ano = agora.getFullYear();
  const mes = String(agora.getMonth() + 1).padStart(2, '0');
  const dia = String(agora.getDate()).padStart(2, '0');
  return `${ano}-${mes}-${dia}`;
};

export const formatarDataBr = (dataIso: string): string => {
  const [ano, mes, dia] = dataIso.split('-');
  return `${dia}/${mes}/${ano}`;
};

export const registroDoAlunoNaData = (
  registros: RegistroFrequencia[],
  alunoId: string,
  data: string,
): RegistroFrequencia | undefined =>
  registros.find((r) => r.alunoId === alunoId && r.data === data);

export const registrosDoAlunoNaData = (
  registros: RegistroFrequencia[],
  alunoId: string,
  data: string,
): RegistroFrequencia[] =>
  registros.filter((r) => r.alunoId === alunoId && r.data === data);

export const registroDoAlunoNaDataDoProfissional = (
  registros: RegistroFrequencia[],
  alunoId: string,
  data: string,
  profissionalId: string | null,
): RegistroFrequencia | undefined =>
  registros.find(
    (r) => r.alunoId === alunoId && r.data === data && (r.profissionalId ?? null) === (profissionalId || null),
  );

export const registrosDoAlunoNoPeriodo = (
  registros: RegistroFrequencia[],
  alunoId: string,
  inicio: string,
  fim: string,
): RegistroFrequencia[] =>
  registros
    .filter((r) => r.alunoId === alunoId && r.data >= inicio && r.data <= fim)
    .sort((a, b) => a.data.localeCompare(b.data));

export const descreverRegistro = (registro: RegistroFrequencia): string => {
  const partes: string[] = [];
  if (registro.presente) {
    partes.push('Presente');
  } else {
    if (registro.motivoAusencia) partes.push(ROTULO_MOTIVO_AUSENCIA[registro.motivoAusencia]);
    if (registro.eventoStatus) partes.push(ROTULO_EVENTO_STATUS[registro.eventoStatus]);
    if (partes.length === 0 && !registro.atividade) partes.push('Ausente (sem motivo lançado)');
  }
  if (registro.atividade) partes.push(registro.atividade);
  if (registro.presente && registro.eventoStatus) partes.push(ROTULO_EVENTO_STATUS[registro.eventoStatus]);
  return partes.join(' + ');
};
