import { describe, expect, it } from 'vitest';
import { montarLinkGoogleCalendar } from './google-calendar';

const base = {
  titulo: 'ANA - EMEI Sol',
  data: '2026-07-20',
  hora: '14:00',
  duracaoMinutos: 45,
  detalhes: '',
  local: 'CEEAP',
};

describe('montarLinkGoogleCalendar', () => {
  it('monta a URL do template com os parâmetros esperados', () => {
    const url = new URL(montarLinkGoogleCalendar(base));
    expect(url.origin + url.pathname).toBe('https://calendar.google.com/calendar/render');
    expect(url.searchParams.get('action')).toBe('TEMPLATE');
    expect(url.searchParams.get('text')).toBe('ANA - EMEI Sol');
    expect(url.searchParams.get('ctz')).toBe('America/Sao_Paulo');
  });

  it('formata início e fim como YYYYMMDDTHHmmSS separados por barra', () => {
    const dates = new URL(montarLinkGoogleCalendar(base)).searchParams.get('dates');
    expect(dates).toBe('20260720T140000/20260720T144500');
  });

  it('não inclui recorrência quando recorrenciaSemanal é ausente', () => {
    const recur = new URL(montarLinkGoogleCalendar(base)).searchParams.get('recur');
    expect(recur).toBeNull();
  });

  it('adiciona RRULE semanal com o dia derivado da data', () => {
    const recur = new URL(montarLinkGoogleCalendar({ ...base, recorrenciaSemanal: true })).searchParams.get('recur');
    const dia = new Date('2026-07-20T14:00:00').getDay();
    const codigo = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'][dia];
    expect(recur).toBe(`RRULE:FREQ=WEEKLY;BYDAY=${codigo}`);
  });
});
