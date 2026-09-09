export interface DadosAgendamento {
  titulo: string;
  data: string;
  hora: string;
  duracaoMinutos: number;
  detalhes: string;
  local: string;
  recorrenciaSemanal?: boolean;
}

const CODIGOS_DIA_SEMANA = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'] as const;

const formatarDataCalendario = (momento: Date): string => {
  const preencher = (n: number) => String(n).padStart(2, '0');
  return (
    `${momento.getFullYear()}${preencher(momento.getMonth() + 1)}${preencher(momento.getDate())}` +
    `T${preencher(momento.getHours())}${preencher(momento.getMinutes())}00`
  );
};

export function montarLinkGoogleCalendar(dados: DadosAgendamento): string {
  const inicio = new Date(`${dados.data}T${dados.hora}:00`);
  const fim = new Date(inicio.getTime() + dados.duracaoMinutos * 60000);
  const parametros = new URLSearchParams({
    action: 'TEMPLATE',
    text: dados.titulo,
    dates: `${formatarDataCalendario(inicio)}/${formatarDataCalendario(fim)}`,
    details: dados.detalhes,
    location: dados.local,
    ctz: 'America/Sao_Paulo',
  });
  if (dados.recorrenciaSemanal) {
    parametros.set('recur', `RRULE:FREQ=WEEKLY;BYDAY=${CODIGOS_DIA_SEMANA[inicio.getDay()]}`);
  }
  return `https://calendar.google.com/calendar/render?${parametros.toString()}`;
}
