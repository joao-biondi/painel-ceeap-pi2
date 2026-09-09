import { AREA_DA_ESPECIALIDADE, ATIVIDADES_PADRAO, DIAS_ATENDIMENTO, type Aluno, type DiaSemana, type EspecialidadeProfissional, type Necessidade, type Profissional, type TipoLembrete } from '../types/dominio';
import { ROTULO_AREA, agendaDoProfissional, ordenarPorNome } from './alunos-util';

const PALAVRA_ESPECIALIDADE: Record<EspecialidadeProfissional, string> = {
  FONO: 'fonoaudióloga',
  PSI: 'psicóloga',
  MULTI: 'equipe multidisciplinar',
  PSICOPEDAGOGIA: 'psicopedagoga',
  PSICOMOTRICIDADE: 'psicomotricista',
};

function areaEmAtendimento(aluno: Aluno, area: Necessidade): boolean {
  if (area === 'FONO') return aluno.statusFono === 'ATENDIMENTO';
  if (area === 'PSI') return aluno.statusPsi === 'ATENDIMENTO';
  return aluno.statusMulti === 'ATENDIMENTO';
}

export const ROTULO_TIPO_LEMBRETE: Record<TipoLembrete, string> = {
  ATENDIMENTO: 'Atendimento',
  RELATORIO: 'Relatório (não vem)',
  DEVOLUTIVA: 'Devolutiva',
};

const PROXIMO_DIA: Record<number, DiaSemana> = { 0: 1, 1: 2, 2: 3, 3: 4, 4: 5, 5: 1, 6: 1 };

export function proximoDiaUtil(hoje: Date): DiaSemana {
  return PROXIMO_DIA[hoje.getDay()];
}

const ATENDIMENTO_DO_ENVIO: Record<DiaSemana, DiaSemana> = { 1: 2, 2: 3, 3: 4, 4: 5, 5: 1 };

export function diaAtendimentoDoEnvio(diaEnvio: DiaSemana): DiaSemana {
  return ATENDIMENTO_DO_ENVIO[diaEnvio];
}

export function diaEnvioPadrao(hoje: Date): DiaSemana {
  const d = hoje.getDay();
  return d >= 1 && d <= 5 ? (d as DiaSemana) : 1;
}

export function proximaDataDoDia(hoje: Date, dia: DiaSemana): Date {
  const data = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
  do {
    data.setDate(data.getDate() + 1);
  } while (data.getDay() !== dia);
  return data;
}

export function formatarDataBR(data: Date): string {
  const dd = String(data.getDate()).padStart(2, '0');
  const mm = String(data.getMonth() + 1).padStart(2, '0');
  return `${dd}/${mm}/${data.getFullYear()}`;
}

export function saudacaoPorHora(hoje: Date): string {
  const h = hoje.getHours();
  if (h < 12) return 'Bom dia';
  if (h < 18) return 'Boa tarde';
  return 'Boa noite';
}

export function rotuloDoDia(dia: DiaSemana): string {
  return DIAS_ATENDIMENTO.find((d) => d.valor === dia)?.rotulo ?? '';
}

export function telefoneDoAluno(aluno: Aluno): string | null {
  return aluno.telefone?.trim() || aluno.ficha?.telefone?.trim() || null;
}

export function profissionalDaArea(
  aluno: Aluno,
  area: Necessidade,
  profissionaisPorId: Map<string, Profissional>,
): Profissional | null {
  for (const id of aluno.profissionalIds) {
    const profissional = profissionaisPorId.get(id);
    if (profissional && AREA_DA_ESPECIALIDADE[profissional.especialidade] === area) return profissional;
  }
  return null;
}

export interface DadosMensagem {
  saudacao: string;
  data: string;
  nome: string;
  hora: string;
  profissional: string;
  tipo: string;
  contaPresenca?: boolean;
  template?: string;
  ehAmanha?: boolean;
}

export function montarMensagemLembrete({ saudacao, data, nome, hora, profissional, tipo, contaPresenca, template, ehAmanha = true }: DadosMensagem): string {
  const horaTexto = hora ? hora : '__:__';
  const quando = ehAmanha ? `amanhã dia ${data}` : `dia ${data}`;
  if (template && template.trim()) {
    return template
      .replace(/\{nome\}/g, nome)
      .replace(/\{horário\}/g, horaTexto)
      .replace(/\{profissional\}/g, profissional)
      .replace(/\{data\}/g, quando)
      .replace(/\{saudação\}/g, saudacao);
  }
  const normal = tipo === '' || tipo === 'Atendimento' || tipo === 'ATENDIMENTO';
  if (tipo === 'Devolutiva' || tipo === 'DEVOLUTIVA') {
    return `${saudacao}, o relatório do(a) ${nome} está pronto. Convidamos os responsáveis a comparecer ${quando} às ${horaTexto}h para a devolutiva (entrega do relatório e conversa) com a ${profissional}, posso confirmar?`;
  }
  if ((!normal && contaPresenca === false) || tipo === 'RELATORIO') {
    const ehRelatorio = tipo === 'RELATORIO' || tipo.toLowerCase() === 'relatório';
    const atividade = ehRelatorio ? 'elaborar o relatório' : tipo;
    return `${saudacao}, informamos que ${quando} o(a) ${nome} não precisa comparecer — a ${profissional} usará o horário das ${horaTexto}h para ${atividade}. Qualquer dúvida, estamos à disposição.`;
  }
  if (!normal) {
    return `${saudacao}, lembrando que ${quando} o(a) ${nome} tem ${tipo} às ${horaTexto}h com a ${profissional}, posso confirmar?`;
  }
  return `${saudacao}, lembrando que ${quando} o(a) ${nome} tem atendimento às ${horaTexto}h com a ${profissional}, posso confirmar?`;
}

export function mensagemPadraoAtividade(nome: string, contaPresenca: boolean): string {
  if (contaPresenca) {
    return `{saudação}, lembrando que {data} o(a) {nome} tem ${nome} às {horário}h com a {profissional}. Podemos confirmar?`;
  }
  return `{saudação}, informamos que {data} o(a) {nome} não precisa comparecer — a {profissional} usará o horário das {horário}h para ${nome}. Qualquer dúvida, estamos à disposição.`;
}

export function mensagemPadraoDaAtividade(nome: string, contaPresenca: boolean): string {
  const conhecida = ATIVIDADES_PADRAO.find((a) => a.nome.toLowerCase() === nome.toLowerCase());
  if (conhecida?.mensagemLembrete) return conhecida.mensagemLembrete;
  return mensagemPadraoAtividade(nome, contaPresenca);
}

export function montarLinkWhatsApp(telefone: string | null, mensagem: string): string | null {
  if (!telefone) return null;
  const digitos = telefone.replace(/\D/g, '');
  if (digitos.length < 10 || digitos.length > 11) return null;
  return `https://wa.me/55${digitos}?text=${encodeURIComponent(mensagem)}`;
}

export interface LinhaLembrete {
  alunoId: string;
  nome: string;
  area: Necessidade;
  rotuloArea: string;
  diaRotulo: string;
  hora: string;
  tipo: string;
  profissional: string;
  telefone: string | null;
  mensagem: string;
  linkWhatsApp: string | null;
}

export interface ContextoLembrete {
  hoje: Date;
  profissionaisPorId: Map<string, Profissional>;
  contaPresencaPorNome?: Map<string, boolean>;
  templatePorNome?: Map<string, string>;
  ehAmanha?: boolean;
}

const ATENDIMENTO_DA_AREA: Record<Necessidade, string> = {
  FONO: 'Fonoaudiológico',
  PSI: 'Psicológico',
  MULTI: 'Multidisciplinar',
};

const ENDERECO_CEEAP =
  'Avenida Paraná, esquina com a Avenida Deputado Arnaldo Busato, 1321 — em frente ao Gued\'s Açaí, bem na esquina.';

function statusDaArea(aluno: Aluno, area: Necessidade): Aluno['statusFono'] {
  if (area === 'FONO') return aluno.statusFono;
  if (area === 'PSI') return aluno.statusPsi;
  return aluno.statusMulti;
}

export interface DadosConvocacao {
  saudacao: string;
  aluno: string;
  areaAtendimento: string;
  escola: string;
  diaRotulo: string;
  data: string;
  ehAmanha: boolean;
  hora: string;
  incluirMae: boolean;
}

export function montarMensagemConvocacao(d: DadosConvocacao): string {
  const quando = d.ehAmanha ? `Amanhã (${d.data})` : `${d.diaRotulo}, ${d.data}`;
  const encaminho = d.escola ? `, enviado pela ${d.escola},` : '';
  const paragrafoMae = d.incluirMae
    ? '\n\nNeste primeiro atendimento, a sessão será somente com a mãe. Os atendimentos seguintes serão com o(a) aluno(a), no mesmo horário.'
    : '';
  return (
    `${d.saudacao}! Tudo bem?\n\n` +
    `Somos do CEEAP — Centro Educacional Especializado de Apoio Pedagógico, da Secretaria Municipal de Educação e Cultura. ` +
    `Recebemos o encaminhamento do(a) ${d.aluno} para atendimento ${d.areaAtendimento}${encaminho} e temos uma vaga disponível.\n\n` +
    `📅 Data: ${quando}\n` +
    `🕐 Horário: ${d.hora}h\n` +
    `📍 Endereço: ${ENDERECO_CEEAP}${paragrafoMae}\n\n` +
    `Podemos confirmar o agendamento? Ficamos no aguardo. 🙏`
  );
}

export interface LinhaConvocacao {
  chave: string;
  alunoId: string;
  nome: string;
  area: Necessidade;
  rotuloArea: string;
  areaAtendimento: string;
  escola: string;
  diaRotulo: string;
  data: string;
  ehAmanha: boolean;
  hora: string;
  telefone: string | null;
}

export interface ContextoConvocacao {
  hoje: Date;
  profissionaisPorId: Map<string, Profissional>;
  nomeInstituicaoPorId: Map<string, string>;
}

const AREAS_CONVOCACAO: Necessidade[] = ['FONO', 'PSI', 'MULTI'];

export function linhasDeConvocacao(alunos: Aluno[], ctx: ContextoConvocacao): LinhaConvocacao[] {
  const amanha = new Date(ctx.hoje.getFullYear(), ctx.hoje.getMonth(), ctx.hoje.getDate() + 1);
  const saida: LinhaConvocacao[] = [];

  for (const aluno of ordenarPorNome(alunos)) {
    const telefone = telefoneDoAluno(aluno);
    const escola = ctx.nomeInstituicaoPorId.get(aluno.instituicaoId) ?? '';
    for (const area of AREAS_CONVOCACAO) {
      if (statusDaArea(aluno, area) !== 'ESPERA') continue;
      const prof = profissionalDaArea(aluno, area, ctx.profissionaisPorId);
      if (!prof) continue;
      const agenda = agendaDoProfissional(aluno, prof.id);
      if (agenda.dias.length === 0 || !agenda.hora) continue;

      let melhor: { data: Date; dia: DiaSemana } | null = null;
      for (const dia of agenda.dias) {
        const dataDia = proximaDataDoDia(ctx.hoje, dia);
        if (!melhor || dataDia < melhor.data) melhor = { data: dataDia, dia };
      }
      if (!melhor) continue;

      saida.push({
        chave: `${aluno.id}-${area}`,
        alunoId: aluno.id,
        nome: aluno.nome,
        area,
        rotuloArea: ROTULO_AREA[area],
        areaAtendimento: ATENDIMENTO_DA_AREA[area],
        escola,
        diaRotulo: rotuloDoDia(melhor.dia),
        data: formatarDataBR(melhor.data),
        ehAmanha: melhor.data.getTime() === amanha.getTime(),
        hora: agenda.hora,
        telefone,
      });
    }
  }

  return saida;
}

export function linhasDeLembrete(alunos: Aluno[], dia: DiaSemana, ctx: ContextoLembrete): LinhaLembrete[] {
  const data = formatarDataBR(proximaDataDoDia(ctx.hoje, dia));
  const saudacao = saudacaoPorHora(ctx.hoje);
  const ehAmanha = ctx.ehAmanha ?? true;
  const diaRotulo = rotuloDoDia(dia);
  const linhas: LinhaLembrete[] = [];

  for (const aluno of ordenarPorNome(alunos)) {
    const telefone = telefoneDoAluno(aluno);
    for (const profId of aluno.profissionalIds) {
      const prof = ctx.profissionaisPorId.get(profId);
      if (!prof) continue;
      const area = AREA_DA_ESPECIALIDADE[prof.especialidade];
      if (!areaEmAtendimento(aluno, area)) continue;
      const agenda = agendaDoProfissional(aluno, profId);
      if (!agenda.dias.includes(dia)) continue;
      const profissional = `${PALAVRA_ESPECIALIDADE[prof.especialidade]} ${prof.nome}`;
      const contaPresenca = ctx.contaPresencaPorNome?.get(agenda.tipo);
      const template = ctx.templatePorNome?.get(agenda.tipo);
      const mensagem = montarMensagemLembrete({
        saudacao,
        data,
        nome: aluno.nome,
        hora: agenda.hora,
        profissional,
        tipo: agenda.tipo,
        contaPresenca,
        template,
        ehAmanha,
      });
      linhas.push({
        alunoId: aluno.id,
        nome: aluno.nome,
        area,
        rotuloArea: ROTULO_AREA[area],
        diaRotulo,
        hora: agenda.hora,
        tipo: agenda.tipo,
        profissional,
        telefone,
        mensagem,
        linkWhatsApp: montarLinkWhatsApp(telefone, mensagem),
      });
    }
  }

  return linhas;
}
