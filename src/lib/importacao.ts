import * as XLSX from 'xlsx';
import type { Aluno, Instituicao, StatusAluno, TipoInstituicao } from '../types/dominio';
import type { DadosCriacao, Repositorio } from './contrato';
import { normalizarNome } from './alunos-util';

interface LinhaImportada {
  nome: string;
  nomeInstituicao: string;
  tipoInstituicao: TipoInstituicao;
  necessidadeFono: boolean;
  necessidadePsi: boolean;
  status: StatusAluno;
  observacoes: string;
}

const dividirColunas = (linha: string): string[] => {
  const sep = linha.includes(';') ? ';' : ',';
  const cols: string[] = [];
  let atual = '';
  let entreAspas = false;
  for (let i = 0; i < linha.length; i++) {
    const char = linha[i];
    if (char === '"' && linha[i + 1] === '"') {
      atual += '"';
      i++;
    } else if (char === '"') {
      entreAspas = !entreAspas;
    } else if (char === sep && !entreAspas) {
      cols.push(atual);
      atual = '';
    } else {
      atual += char;
    }
  }
  cols.push(atual);
  return cols;
};

const nomeValido = (texto: string): boolean => {
  if (!texto) return false;
  const lower = texto.toLowerCase().trim();
  if (
    lower.includes('fila de espera') ||
    lower === 'ver' ||
    lower === 'fonoaudiólogo' ||
    lower === 'psicólogo' ||
    lower === 'atendidos' ||
    lower === 'em atendimento'
  ) {
    return false;
  }
  if (
    /^\d{4}$/.test(lower) ||
    /^\d+º?$/.test(lower) ||
    lower.includes('realizado triagem') ||
    lower.includes('atendimento com') ||
    lower.length < 3
  ) {
    return false;
  }
  return true;
};

const limparNome = (nome: string): string =>
  normalizarNome(nome.replace(/\([^)]*\)/g, ''));

const deduzirTipo = (nomeUpper: string, categoriaAtual: TipoInstituicao): TipoInstituicao => {
  if (nomeUpper.includes('ESCOLA') || nomeUpper.includes('COLEGIO') || nomeUpper.includes('COLÉGIO')) {
    return 'ESCOLA';
  }
  if (nomeUpper.includes('CMEI')) return 'CMEI';
  return categoriaAtual;
};

const deduzirStatus = (observacao: string): StatusAluno => {
  const lower = observacao.toLowerCase();
  if (lower.includes('particular') || lower.includes('arquivar')) return 'CONCLUIDO';
  if (
    lower.includes('atendid') ||
    lower.includes('triagem') ||
    lower.includes('1º') ||
    lower.includes('2º')
  ) {
    return 'ATENDIMENTO';
  }
  return 'ESPERA';
};

export function extrairLinhasDeTexto(texto: string): LinhaImportada[] {
  const linhas = texto.split(/\r?\n/);
  const resultado: LinhaImportada[] = [];
  let instituicaoAtual: { nome: string; tipo: TipoInstituicao } | null = null;
  let categoriaAtual: TipoInstituicao = 'CMEI';

  for (const linha of linhas) {
    if (!linha.trim()) continue;
    const cols = dividirColunas(linha);
    if (cols.length < 3) continue;

    const col0 = cols[0]?.trim() || '';
    const col1 = cols[1]?.trim() || '';
    const col2 = cols[2]?.trim() || '';
    const col3 = cols[3]?.trim() || '';
    const col0Upper = col0.toUpperCase();

    if (col0Upper === 'ESCOLA' || col0Upper === 'ESCOLAS') categoriaAtual = 'ESCOLA';
    else if (col0Upper === 'CMEI' || col0Upper === 'CMEIS') categoriaAtual = 'CMEI';

    const ehLinhaDeCabecalho = col1 === 'FONOAUDIÓLOGO' || col2 === 'PSICÓLOGO';
    const ehRotuloDeSecao =
      col0Upper === 'ESCOLA' || col0Upper === 'ESCOLAS' || col0Upper === 'CMEI' || col0Upper === 'CMEIS';

    if (col0 && !ehRotuloDeSecao && !col0.toLowerCase().includes('fila de espera')) {
      instituicaoAtual = { nome: normalizarNome(col0), tipo: deduzirTipo(col0Upper, categoriaAtual) };
    }
    if (ehLinhaDeCabecalho) continue;

    const fonoValido = nomeValido(col1);
    const psiValido = nomeValido(col2);
    if ((fonoValido || psiValido) && instituicaoAtual) {
      resultado.push({
        nome: limparNome((fonoValido ? col1 : '') || (psiValido ? col2 : '')),
        nomeInstituicao: instituicaoAtual.nome,
        tipoInstituicao: instituicaoAtual.tipo,
        necessidadeFono: fonoValido,
        necessidadePsi: psiValido,
        status: deduzirStatus(col3),
        observacoes: col3,
      });
    }
  }
  return resultado;
}

export async function lerArquivoComoTexto(arquivo: File): Promise<string> {
  if (arquivo.name.toLowerCase().endsWith('.csv')) {
    return arquivo.text();
  }
  const buffer = await arquivo.arrayBuffer();
  const workbook = XLSX.read(new Uint8Array(buffer), { type: 'array' });
  return workbook.SheetNames.map((nome) =>
    XLSX.utils.sheet_to_csv(workbook.Sheets[nome]),
  ).join('\n');
}

export interface ResumoImportacao {
  instituicoesCriadas: number;
  alunosCriados: number;
  alunosAtualizados: number;
}

export async function executarImportacao(
  texto: string,
  alunosExistentes: Aluno[],
  instituicoesExistentes: Instituicao[],
  repositorioAlunos: Repositorio<Aluno>,
  repositorioInstituicoes: Repositorio<Instituicao>,
): Promise<ResumoImportacao> {
  const linhas = extrairLinhasDeTexto(texto);
  const resumo: ResumoImportacao = {
    instituicoesCriadas: 0,
    alunosCriados: 0,
    alunosAtualizados: 0,
  };

  const idInstituicaoPorNome = new Map(
    instituicoesExistentes.map((i) => [normalizarNome(i.nome), i.id]),
  );

  for (const linha of linhas) {
    if (!idInstituicaoPorNome.has(linha.nomeInstituicao)) {
      const id = await repositorioInstituicoes.criar({
        nome: linha.nomeInstituicao,
        tipo: linha.tipoInstituicao,
      });
      idInstituicaoPorNome.set(linha.nomeInstituicao, id);
      resumo.instituicoesCriadas++;
    }
  }

  const alunoPorChave = new Map(
    alunosExistentes.map((a) => [`${normalizarNome(a.nome)}_${a.instituicaoId}`, a]),
  );
  const processadosNesteLote = new Map<string, { linha: LinhaImportada; instituicaoId: string }>();

  for (const linha of linhas) {
    const instituicaoId = idInstituicaoPorNome.get(linha.nomeInstituicao);
    if (!instituicaoId) continue;
    const chave = `${linha.nome}_${instituicaoId}`;

    const existente = alunoPorChave.get(chave);
    if (existente) {
      const dados: Partial<Aluno> = {};
      if (linha.necessidadeFono && !existente.necessidadeFono) {
        dados.necessidadeFono = true;
        dados.statusFono = existente.statusFono ?? linha.status;
      }
      if (linha.necessidadePsi && !existente.necessidadePsi) {
        dados.necessidadePsi = true;
        dados.statusPsi = existente.statusPsi ?? linha.status;
      }
      if (linha.observacoes && existente.observacoes !== linha.observacoes) {
        dados.observacoes = existente.observacoes
          ? `${existente.observacoes} | ${linha.observacoes}`
          : linha.observacoes;
      }
      if (Object.keys(dados).length > 0) {
        await repositorioAlunos.atualizar(existente.id, dados);
        alunoPorChave.set(chave, { ...existente, ...dados });
        resumo.alunosAtualizados++;
      }
      continue;
    }

    const noLote = processadosNesteLote.get(chave);
    if (noLote) {
      noLote.linha = {
        ...noLote.linha,
        necessidadeFono: noLote.linha.necessidadeFono || linha.necessidadeFono,
        necessidadePsi: noLote.linha.necessidadePsi || linha.necessidadePsi,
        observacoes: linha.observacoes
          ? noLote.linha.observacoes
            ? `${noLote.linha.observacoes} | ${linha.observacoes}`
            : linha.observacoes
          : noLote.linha.observacoes,
      };
      continue;
    }
    processadosNesteLote.set(chave, { linha: { ...linha }, instituicaoId });
  }

  for (const { linha, instituicaoId } of processadosNesteLote.values()) {
    const dados: DadosCriacao<Aluno> = {
      nome: linha.nome,
      instituicaoId,
      necessidadeFono: linha.necessidadeFono,
      necessidadePsi: linha.necessidadePsi,
      necessidadeMulti: false,
      statusFono: linha.necessidadeFono ? linha.status : null,
      statusPsi: linha.necessidadePsi ? linha.status : null,
      statusMulti: null,
      profissionalIds: [],
      observacoes: linha.observacoes,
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
    };
    await repositorioAlunos.criar(dados);
    resumo.alunosCriados++;
  }

  return resumo;
}
