import { describe, expect, it } from 'vitest';
import type { Aluno, Profissional } from '../types/dominio';
import {
  diaAtendimentoDoEnvio,
  diaEnvioPadrao,
  linhasDeLembrete,
  montarLinkWhatsApp,
  montarMensagemLembrete,
  profissionalDaArea,
  proximaDataDoDia,
  proximoDiaUtil,
  saudacaoPorHora,
} from './lembretes';

const criarAluno = (over: Partial<Aluno> = {}): Aluno => ({
  id: 'a1',
  criadoEm: '2026-01-01T00:00:00.000Z',
  arquivadoEm: null,
  nome: 'JOÃO',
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

const prof = (over: Partial<Profissional> = {}): Profissional => ({
  id: 'p1',
  criadoEm: '2026-01-01T00:00:00.000Z',
  arquivadoEm: null,
  nome: 'Ana',
  especialidade: 'PSI',
  ...over,
});

describe('diaAtendimentoDoEnvio', () => {
  it('seg envia p/ ter, ter p/ qua, qua p/ qui, qui p/ sex, sex p/ seg', () => {
    expect(diaAtendimentoDoEnvio(1)).toBe(2);
    expect(diaAtendimentoDoEnvio(2)).toBe(3);
    expect(diaAtendimentoDoEnvio(3)).toBe(4);
    expect(diaAtendimentoDoEnvio(4)).toBe(5);
    expect(diaAtendimentoDoEnvio(5)).toBe(1);
  });
});

describe('diaEnvioPadrao', () => {
  it('em dia útil usa o próprio dia', () => {
    expect(diaEnvioPadrao(new Date('2026-07-24T09:00:00'))).toBe(5); // sexta
    expect(diaEnvioPadrao(new Date('2026-07-27T09:00:00'))).toBe(1); // segunda
  });
  it('no fim de semana cai na segunda', () => {
    expect(diaEnvioPadrao(new Date('2026-07-25T09:00:00'))).toBe(1); // sábado
    expect(diaEnvioPadrao(new Date('2026-07-26T09:00:00'))).toBe(1); // domingo
  });
});

describe('proximoDiaUtil', () => {
  it('na sexta aponta para segunda', () => {
    expect(proximoDiaUtil(new Date('2026-07-24T09:00:00'))).toBe(1); // sexta
  });
  it('na quinta aponta para sexta', () => {
    expect(proximoDiaUtil(new Date('2026-07-23T09:00:00'))).toBe(5); // quinta
  });
  it('no fim de semana aponta para segunda', () => {
    expect(proximoDiaUtil(new Date('2026-07-25T09:00:00'))).toBe(1); // sábado
    expect(proximoDiaUtil(new Date('2026-07-26T09:00:00'))).toBe(1); // domingo
  });
  it('no meio da semana aponta para o dia seguinte', () => {
    expect(proximoDiaUtil(new Date('2026-07-21T09:00:00'))).toBe(3); // terça -> quarta
  });
});

describe('proximaDataDoDia', () => {
  it('retorna a próxima ocorrência do dia alvo', () => {
    const data = proximaDataDoDia(new Date('2026-07-24T09:00:00'), 1); // sexta -> segunda 27/07
    expect(data.getDate()).toBe(27);
    expect(data.getMonth()).toBe(6);
  });
});

describe('saudacaoPorHora', () => {
  it('varia conforme a hora', () => {
    expect(saudacaoPorHora(new Date('2026-07-20T09:00:00'))).toBe('Bom dia');
    expect(saudacaoPorHora(new Date('2026-07-20T14:00:00'))).toBe('Boa tarde');
    expect(saudacaoPorHora(new Date('2026-07-20T20:00:00'))).toBe('Boa noite');
  });
});

describe('montarLinkWhatsApp', () => {
  it('prefixa 55 e faz encode', () => {
    const link = montarLinkWhatsApp('(45) 99999-8888', 'oi tudo bem?');
    expect(link).toBe('https://wa.me/5545999998888?text=oi%20tudo%20bem%3F');
  });
  it('retorna null sem telefone', () => {
    expect(montarLinkWhatsApp(null, 'x')).toBeNull();
  });
  it('retorna null com telefone inválido', () => {
    expect(montarLinkWhatsApp('123', 'x')).toBeNull();
  });
});

describe('profissionalDaArea', () => {
  it('acha o profissional da especialidade correspondente', () => {
    const aluno = criarAluno({ profissionalIds: ['p1'] });
    const mapa = new Map([['p1', prof({ id: 'p1', nome: 'Ana', especialidade: 'PSI' })]]);
    expect(profissionalDaArea(aluno, 'PSI', mapa)?.nome).toBe('Ana');
    expect(profissionalDaArea(aluno, 'FONO', mapa)).toBeNull();
  });

  it('psicopedagoga/psicomotricista mapeiam para a área MULTI', () => {
    const aluno = criarAluno({ profissionalIds: ['p1'] });
    const psicoped = new Map([['p1', prof({ id: 'p1', nome: 'Bia', especialidade: 'PSICOPEDAGOGIA' })]]);
    expect(profissionalDaArea(aluno, 'MULTI', psicoped)?.nome).toBe('Bia');
    expect(profissionalDaArea(aluno, 'PSI', psicoped)).toBeNull();
  });
});

describe('montarMensagemLembrete', () => {
  it('atendimento: substitui os campos e usa o horário informado', () => {
    const msg = montarMensagemLembrete({ saudacao: 'Bom dia', data: '27/07/2026', nome: 'JOÃO', hora: '14:00', profissional: 'psicóloga Ana', tipo: 'ATENDIMENTO' });
    expect(msg).toBe('Bom dia, lembrando que amanhã dia 27/07/2026 o(a) JOÃO tem atendimento às 14:00h com a psicóloga Ana, posso confirmar?');
  });
  it('sem ehAmanha remove o "amanhã" e mantém a data', () => {
    const msg = montarMensagemLembrete({ saudacao: 'Boa noite', data: '03/08/2026', nome: 'ÁGATHA', hora: '16:30', profissional: 'psicóloga ANDRÉIA', tipo: 'RELATORIO', ehAmanha: false });
    expect(msg).not.toContain('amanhã');
    expect(msg).toContain('informamos que dia 03/08/2026 o(a) ÁGATHA não precisa comparecer');
  });
  it('usa __:__ quando não há horário', () => {
    const msg = montarMensagemLembrete({ saudacao: 'Bom dia', data: '27/07/2026', nome: 'JOÃO', hora: '', profissional: 'psicóloga', tipo: 'ATENDIMENTO' });
    expect(msg).toContain('às __:__h com a psicóloga');
  });
  it('relatório: avisa que a criança não precisa comparecer', () => {
    const msg = montarMensagemLembrete({ saudacao: 'Bom dia', data: '27/07/2026', nome: 'JOÃO', hora: '14:00', profissional: 'psicóloga Ana', tipo: 'RELATORIO' });
    expect(msg).toContain('não precisa comparecer');
    expect(msg).toContain('elaborar o relatório');
  });
  it('devolutiva: convida os responsáveis para a entrega e conversa', () => {
    const msg = montarMensagemLembrete({ saudacao: 'Bom dia', data: '27/07/2026', nome: 'JOÃO', hora: '14:00', profissional: 'psicóloga Ana', tipo: 'DEVOLUTIVA' });
    expect(msg).toContain('devolutiva');
    expect(msg).toContain('Convidamos os responsáveis');
  });
});

describe('linhasDeLembrete', () => {
  const ctx = (profs: [string, Profissional][] = []) => ({
    hoje: new Date('2026-07-23T09:00:00'), // quinta -> alvo sexta (dia 5)
    profissionaisPorId: new Map(profs),
  });

  it('inclui só quem tem a área em atendimento e a agenda no dia', () => {
    const aluno = criarAluno({
      necessidadePsi: true,
      statusPsi: 'ATENDIMENTO',
      profissionalIds: ['p1'],
      agendaPorProfissional: { p1: { dias: [5], hora: '10:00', tipo: 'ATENDIMENTO' } },
    });
    const linhas = linhasDeLembrete([aluno], 5, ctx([['p1', prof()]]));
    expect(linhas).toHaveLength(1);
    expect(linhas[0].profissional).toBe('psicóloga Ana');
    expect(linhas[0].hora).toBe('10:00');
  });

  it('ignora área fora de atendimento ou agenda em outro dia', () => {
    const espera = criarAluno({
      necessidadePsi: true,
      statusPsi: 'ESPERA',
      profissionalIds: ['p1'],
      agendaPorProfissional: { p1: { dias: [5], hora: '', tipo: 'ATENDIMENTO' } },
    });
    const outroDia = criarAluno({
      id: 'a2',
      necessidadePsi: true,
      statusPsi: 'ATENDIMENTO',
      profissionalIds: ['p1'],
      agendaPorProfissional: { p1: { dias: [1], hora: '', tipo: 'ATENDIMENTO' } },
    });
    expect(linhasDeLembrete([espera, outroDia], 5, ctx([['p1', prof()]]))).toHaveLength(0);
  });

  it('gera uma linha por profissional no mesmo dia', () => {
    const aluno = criarAluno({
      necessidadeFono: true,
      statusFono: 'ATENDIMENTO',
      necessidadePsi: true,
      statusPsi: 'ATENDIMENTO',
      profissionalIds: ['p1', 'p2'],
      agendaPorProfissional: {
        p1: { dias: [5], hora: '', tipo: 'ATENDIMENTO' },
        p2: { dias: [5], hora: '', tipo: 'ATENDIMENTO' },
      },
    });
    const mapa: [string, Profissional][] = [
      ['p1', prof({ id: 'p1', nome: 'Ana', especialidade: 'PSI' })],
      ['p2', prof({ id: 'p2', nome: 'Bia', especialidade: 'FONO' })],
    ];
    const linhas = linhasDeLembrete([aluno], 5, ctx(mapa));
    expect(linhas).toHaveLength(2);
    expect(linhas.map((l) => l.area).sort()).toEqual(['FONO', 'PSI']);
  });

  it('separa dois profissionais da mesma área (MULTI) pelo dia de cada um', () => {
    const aluno = criarAluno({
      necessidadeMulti: true,
      statusMulti: 'ATENDIMENTO',
      profissionalIds: ['p1', 'p2'],
      agendaPorProfissional: {
        p1: { dias: [5], hora: '', tipo: 'ATENDIMENTO' },
        p2: { dias: [1], hora: '', tipo: 'ATENDIMENTO' },
      },
    });
    const mapa: [string, Profissional][] = [
      ['p1', prof({ id: 'p1', nome: 'Sandra', especialidade: 'PSICOMOTRICIDADE' })],
      ['p2', prof({ id: 'p2', nome: 'Juliana', especialidade: 'PSICOPEDAGOGIA' })],
    ];
    const linhas = linhasDeLembrete([aluno], 5, ctx(mapa));
    expect(linhas).toHaveLength(1);
    expect(linhas[0].profissional).toBe('psicomotricista Sandra');
  });

  it('não gera lembrete sem profissional atribuído', () => {
    const aluno = criarAluno({ necessidadePsi: true, statusPsi: 'ATENDIMENTO', profissionalIds: [] });
    expect(linhasDeLembrete([aluno], 5, ctx())).toHaveLength(0);
  });
});
