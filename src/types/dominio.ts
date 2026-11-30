export type Necessidade = 'FONO' | 'PSI' | 'MULTI';

export type StatusAluno = 'ESPERA' | 'ATENDIMENTO' | 'CONCLUIDO';

export type TipoInstituicao = 'CMEI' | 'ESCOLA';

export type MotivoAusencia =
  | 'FALTA'
  | 'FERIADO'
  | 'RECESSO'
  | 'NAO_ATENDEU'
  | 'ATESTADO'
  | 'OUTROS';

export type EventoStatus = 'ALTA' | 'ARQUIVAMENTO' | 'TRANSFERENCIA';

export interface DocumentoBase {
  id: string;
  criadoEm: string;
  arquivadoEm: string | null;
}

export interface Instituicao extends DocumentoBase {
  nome: string;
  tipo: TipoInstituicao;
}

export interface Atividade extends DocumentoBase {
  nome: string;
  contaPresenca: boolean;
  mensagemLembrete?: string;
}

export const ATIVIDADES_PADRAO: { nome: string; contaPresenca: boolean; mensagemLembrete?: string }[] = [
  {
    nome: 'Devolutiva',
    contaPresenca: true,
    mensagemLembrete: '{saudação}, o relatório do(a) {nome} está pronto. Convidamos os responsáveis a comparecer {data} às {horário}h para a devolutiva (entrega do relatório e conversa) com a {profissional}. Podemos confirmar?',
  },
  {
    nome: 'Relatório',
    contaPresenca: false,
    mensagemLembrete: '{saudação}, informamos que {data} o(a) {nome} não precisa comparecer — a {profissional} usará o horário das {horário}h para elaborar o relatório. Qualquer dúvida, estamos à disposição.',
  },
  {
    nome: 'Escala criança',
    contaPresenca: true,
    mensagemLembrete: '{saudação}, lembrando que {data} o(a) {nome} tem a aplicação de escala às {horário}h com a {profissional}. Podemos confirmar?',
  },
  {
    nome: 'Escalas pais/resp.',
    contaPresenca: true,
    mensagemLembrete: '{saudação}, informamos que {data} não é necessário trazer o(a) {nome} — pedimos que os responsáveis compareçam às {horário}h com a {profissional} para a aplicação das escalas. Podemos confirmar?',
  },
  {
    nome: 'WISC',
    contaPresenca: true,
    mensagemLembrete: '{saudação}, lembrando que {data} o(a) {nome} tem a aplicação do WISC às {horário}h com a {profissional}. Podemos confirmar?',
  },
];

export type EspecialidadeProfissional = 'FONO' | 'PSI' | 'MULTI' | 'PSICOPEDAGOGIA' | 'PSICOMOTRICIDADE';

export const AREA_DA_ESPECIALIDADE: Record<EspecialidadeProfissional, Necessidade> = {
  FONO: 'FONO',
  PSI: 'PSI',
  MULTI: 'MULTI',
  PSICOPEDAGOGIA: 'MULTI',
  PSICOMOTRICIDADE: 'MULTI',
};

export const ROTULO_ESPECIALIDADE: Record<EspecialidadeProfissional, string> = {
  FONO: 'Fonoaudiologia',
  PSI: 'Psicologia',
  MULTI: 'Multidisciplinar',
  PSICOPEDAGOGIA: 'Psicopedagogia',
  PSICOMOTRICIDADE: 'Psicomotricista',
};

export interface Profissional extends DocumentoBase {
  nome: string;
  especialidade: EspecialidadeProfissional;
}

export const LIMITE_PROFISSIONAIS_POR_ALUNO = 5;

export const LIMITE_FICHA_ASSINADA_KB = 500;

export type DiaSemana = 1 | 2 | 3 | 4 | 5;

export type TipoLembrete = 'ATENDIMENTO' | 'RELATORIO' | 'DEVOLUTIVA';

export interface AgendaProfissional {
  dias: DiaSemana[];
  hora: string;
  tipo: string;
}

export const DIAS_ATENDIMENTO: { valor: DiaSemana; rotulo: string; abreviacao: string }[] = [
  { valor: 1, rotulo: 'Segunda', abreviacao: 'Seg' },
  { valor: 2, rotulo: 'Terça', abreviacao: 'Ter' },
  { valor: 3, rotulo: 'Quarta', abreviacao: 'Qua' },
  { valor: 4, rotulo: 'Quinta', abreviacao: 'Qui' },
  { valor: 5, rotulo: 'Sexta', abreviacao: 'Sex' },
];

export interface FichaAssinada {
  nomeArquivo: string;
  dataUrl: string;
  anexadaEm: string;
}

export interface FichaEncaminhamento {
  cgm: string;
  dataNascimento: string;
  sexo: string;
  anoSerie: string;
  turma: string;
  periodo: string;
  mae: string;
  pai: string;
  endereco: string;
  telefone: string;
  dataEncaminhamento: string;
  sintese: string;
  pergunta1: string;
  pergunta2: string;
  pergunta3: string;
  pergunta4: string;
  pergunta5: string;
  respProfessor: string;
  respDiretor: string;
  respCoordenador: string;
  respPsicopedagogo: string;
}

export interface AlunoOperacional extends DocumentoBase {
  nome: string;
  instituicaoId: string;
  necessidadeFono: boolean;
  necessidadePsi: boolean;
  necessidadeMulti: boolean;
  statusFono: StatusAluno | null;
  statusPsi: StatusAluno | null;
  statusMulti: StatusAluno | null;
  profissionalIds: string[];
  isNew: boolean;
  diasFono: DiaSemana[];
  diasPsi: DiaSemana[];
  diasMulti: DiaSemana[];
  horaFono?: string;
  horaPsi?: string;
  horaMulti?: string;
  tipoFono?: TipoLembrete;
  tipoPsi?: TipoLembrete;
  tipoMulti?: TipoLembrete;
  agendaPorProfissional?: Record<string, AgendaProfissional>;
}

export interface FichaAluno {
  observacoes: string;
  enviadoPor: string | null;
  prioridade: string | null;
  motivoPrioridade: string | null;
  motivoArquivamento: string | null;
  ficha: FichaEncaminhamento | null;
  fichaAssinada: FichaAssinada | null;
  telefone?: string | null;
  portalTokenHash?: string | null;
}

export interface Aluno extends AlunoOperacional, FichaAluno {}

export interface RegistroFrequencia extends DocumentoBase {
  scope?: 'student-frequency';
  orgId?: string;
  alunoId: string;
  data: string;
  presente: boolean;
  motivoAusencia: MotivoAusencia | null;
  eventoStatus: EventoStatus | null;
  atividade?: string | null;
  profissionalId: string | null;
  observacao: string;
}

export type PapelUsuario = 'gestora' | 'profissional' | 'recepcionista';

export function normalizarPapel(valor: unknown): PapelUsuario {
  return valor === 'gestora' || valor === 'recepcionista' ? valor : 'profissional';
}

export interface Usuario {
  uid: string;
  nome: string;
  papel: PapelUsuario;
  profissionalId: string | null;
}

export interface RegistroHistorico extends DocumentoBase {
  alunoId: string;
  autorUid: string | null;
  autorNome: string;
  resumo: string;
}
