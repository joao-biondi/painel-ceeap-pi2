const MAX_NOME = 200;
const MAX_ID_INSTITUICAO = 128;
const MAX_OBSERVACOES = 4000;
const MAX_PRIORIDADE = 80;
const MAX_MOTIVO_PRIORIDADE = 2000;
const MAX_PDF_KB = 500;

const CAMPOS_FICHA: Record<string, number> = {
  cgm: 50,
  dataNascimento: 10,
  sexo: 32,
  anoSerie: 50,
  turma: 50,
  periodo: 32,
  mae: 120,
  pai: 120,
  endereco: 300,
  telefone: 32,
  dataEncaminhamento: 10,
  sintese: MAX_OBSERVACOES,
  pergunta1: MAX_OBSERVACOES,
  pergunta2: MAX_OBSERVACOES,
  pergunta3: MAX_OBSERVACOES,
  pergunta4: MAX_OBSERVACOES,
  pergunta5: 1000,
  respProfessor: 120,
  respDiretor: 120,
  respCoordenador: 120,
  respPsicopedagogo: 120,
};

const CAMPOS_ENCAMINHAMENTO = [
  'nome',
  'instituicaoId',
  'necessidadeFono',
  'necessidadePsi',
  'necessidadeMulti',
  'observacoes',
  'ficha',
  'prioridade',
  'motivoPrioridade',
  'enviadoPor',
] as const;

export interface PortalReferralInput {
  nome: string;
  instituicaoId: string;
  necessidadeFono: boolean;
  necessidadePsi: boolean;
  necessidadeMulti: boolean;
  observacoes: string;
  ficha: Record<keyof typeof CAMPOS_FICHA, string>;
  prioridade: string;
  motivoPrioridade: string;
  enviadoPor: string | null;
}

export interface SignedPdfInput {
  nomeArquivo: string;
  dataUrl: string;
}

export class PortalPayloadError extends Error {
  readonly code = 'invalid-argument';

  constructor(message: string) {
    super(message);
    this.name = 'PortalPayloadError';
  }
}

function comoRegistro(valor: unknown, campo: string): Record<string, unknown> {
  if (typeof valor !== 'object' || valor === null || Array.isArray(valor)) {
    throw new PortalPayloadError(`${campo} deve ser um objeto.`);
  }
  return valor as Record<string, unknown>;
}

function validarChaves(
  valor: Record<string, unknown>,
  permitidas: readonly string[],
  campo: string,
): void {
  const extras = Object.keys(valor).filter((chave) => !permitidas.includes(chave));
  if (extras.length > 0) throw new PortalPayloadError(`${campo} contém campos não permitidos.`);
}

function lerTexto(valor: unknown, campo: string, max: number): string {
  if (typeof valor !== 'string') throw new PortalPayloadError(`${campo} deve ser texto.`);
  if (valor.length > max) throw new PortalPayloadError(`${campo} excede o limite permitido.`);
  return valor;
}

function lerBooleano(valor: unknown, campo: string): boolean {
  if (typeof valor !== 'boolean') throw new PortalPayloadError(`${campo} deve ser booleano.`);
  return valor;
}

export function parsePortalReferral(input: unknown): PortalReferralInput {
  const dados = comoRegistro(input, 'encaminhamento');
  validarChaves(dados, CAMPOS_ENCAMINHAMENTO, 'encaminhamento');

  const nome = lerTexto(dados.nome, 'nome', MAX_NOME).trim();
  const instituicaoId = lerTexto(dados.instituicaoId, 'instituicaoId', MAX_ID_INSTITUICAO).trim();
  if (!nome) throw new PortalPayloadError('nome é obrigatório.');
  if (!instituicaoId) throw new PortalPayloadError('instituicaoId é obrigatório.');

  const necessidadeFono = lerBooleano(dados.necessidadeFono, 'necessidadeFono');
  const necessidadePsi = lerBooleano(dados.necessidadePsi, 'necessidadePsi');
  const necessidadeMulti = lerBooleano(dados.necessidadeMulti, 'necessidadeMulti');
  if (!necessidadeFono && !necessidadePsi && !necessidadeMulti) {
    throw new PortalPayloadError('Selecione ao menos uma necessidade.');
  }

  const fichaBruta = comoRegistro(dados.ficha, 'ficha');
  const camposFicha = Object.keys(CAMPOS_FICHA);
  validarChaves(fichaBruta, camposFicha, 'ficha');
  for (const chave of camposFicha) {
    if (!(chave in fichaBruta)) throw new PortalPayloadError(`ficha.${chave} é obrigatório.`);
  }

  const ficha: Record<string, string> = {};
  for (const [campo, limite] of Object.entries(CAMPOS_FICHA)) {
    ficha[campo] = lerTexto(fichaBruta[campo], `ficha.${campo}`, limite);
  }

  const observacoes = lerTexto(dados.observacoes, 'observacoes', MAX_OBSERVACOES);
  if (observacoes !== ficha.sintese) {
    throw new PortalPayloadError('observacoes deve corresponder a ficha.sintese.');
  }

  const prioridade = lerTexto(dados.prioridade, 'prioridade', MAX_PRIORIDADE);
  const motivoPrioridade = lerTexto(dados.motivoPrioridade, 'motivoPrioridade', MAX_MOTIVO_PRIORIDADE);
  const enviadoPorValor = dados.enviadoPor;
  const enviadoPor =
    enviadoPorValor === null ? null : lerTexto(enviadoPorValor, 'enviadoPor', 120).trim() || null;

  return {
    nome,
    instituicaoId,
    necessidadeFono,
    necessidadePsi,
    necessidadeMulti,
    observacoes,
    ficha: ficha as PortalReferralInput['ficha'],
    prioridade,
    motivoPrioridade,
    enviadoPor,
  };
}

export function parseSignedPdf(input: unknown): SignedPdfInput {
  const dados = comoRegistro(input, 'fichaAssinada');
  validarChaves(dados, ['nomeArquivo', 'dataUrl'], 'fichaAssinada');
  const nomeArquivo = lerTexto(dados.nomeArquivo, 'nomeArquivo', 200).trim();
  const dataUrl = lerTexto(dados.dataUrl, 'dataUrl', 700_000);
  const prefixo = 'data:application/pdf;base64,';

  if (!nomeArquivo || /[\\/\x00-\x1f]/.test(nomeArquivo)) {
    throw new PortalPayloadError('nomeArquivo inválido.');
  }
  if (!dataUrl.startsWith(prefixo)) throw new PortalPayloadError('O anexo deve ser um PDF.');

  const encoded = dataUrl.slice(prefixo.length);
  if (!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(encoded)) {
    throw new PortalPayloadError('Conteúdo PDF inválido.');
  }

  const bytes = Buffer.from(encoded, 'base64');
  if (bytes.length > MAX_PDF_KB * 1024) throw new PortalPayloadError('PDF excede o limite de 500 KB.');
  if (bytes.length < 5 || bytes.toString('ascii', 0, 5) !== '%PDF-') {
    throw new PortalPayloadError('O conteúdo não possui cabeçalho PDF válido.');
  }

  return { nomeArquivo, dataUrl };
}
