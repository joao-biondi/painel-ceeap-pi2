import { jsPDF } from 'jspdf';
import type { FichaEncaminhamento } from '../types/dominio';
import { BRASAO_SANTA_HELENA } from './brasao-santa-helena';

const MARGEM = 18;
const LARGURA_PAGINA = 210;
const ALTURA_PAGINA = 297;
const LARGURA_UTIL = LARGURA_PAGINA - MARGEM * 2;
const LIMITE_INFERIOR = ALTURA_PAGINA - 24;
const ENTRELINHA = 7;

export interface DadosFichaPdf {
  nome: string;
  nomeEscola: string;
  ficha: FichaEncaminhamento;
  prioridade: string | null;
  motivoPrioridade: string | null;
}

interface Cursor {
  y: number;
}

const formatarDataPtBr = (valor: string): string => {
  if (/^\d{4}-\d{2}-\d{2}$/.test(valor)) {
    const [ano, mes, dia] = valor.split('-');
    return `${dia}/${mes}/${ano}`;
  }
  return valor;
};

const calcularIdade = (dataNascimento: string): string => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dataNascimento)) return '';
  const nascimento = new Date(`${dataNascimento}T00:00:00`);
  const hoje = new Date();
  let idade = hoje.getFullYear() - nascimento.getFullYear();
  const aniversarioPendente =
    hoje.getMonth() < nascimento.getMonth() ||
    (hoje.getMonth() === nascimento.getMonth() && hoje.getDate() < nascimento.getDate());
  if (aniversarioPendente) idade--;
  return idade >= 0 ? `${idade} anos` : '';
};

const desenharCabecalho = (doc: jsPDF): number => {
  doc.setDrawColor(40);
  doc.setLineWidth(0.4);
  doc.rect(12, 6, LARGURA_PAGINA - 24, ALTURA_PAGINA - 12);
  doc.setLineWidth(0.2);
  doc.addImage(BRASAO_SANTA_HELENA, 'PNG', MARGEM - 2, 9, 20, 22);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Município de Santa Helena', LARGURA_PAGINA / 2 + 8, 14, { align: 'center' });
  doc.setFontSize(10);
  doc.text('Estado do Paraná – CNPJ 76.206.457/0001-19', LARGURA_PAGINA / 2 + 8, 19, { align: 'center' });
  doc.text('Secretaria Municipal de Educação e Cultura - SMEC', LARGURA_PAGINA / 2 + 8, 24, { align: 'center' });
  doc.text('CEEAP – Centro Educacional Especializado de Apoio Pedagógico', LARGURA_PAGINA / 2 + 8, 29, { align: 'center' });
  return 42;
};

const desenharRodape = (doc: jsPDF): void => {
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text(
    'Avenida Paraná esq. com Av. Arnaldo Busato, 1321 – Centro – Santa Helena /PR – CEP 85892-000',
    LARGURA_PAGINA / 2,
    ALTURA_PAGINA - 14,
    { align: 'center' },
  );
  doc.text('Telefones (45) 3268-8388 / (45) 3268-8389', LARGURA_PAGINA / 2, ALTURA_PAGINA - 10, {
    align: 'center',
  });
};

const garantirEspaco = (doc: jsPDF, cursor: Cursor, alturaNecessaria: number): void => {
  if (cursor.y + alturaNecessaria > LIMITE_INFERIOR) {
    desenharRodape(doc);
    doc.addPage();
    cursor.y = desenharCabecalho(doc);
  }
};

const escreverLinha = (doc: jsPDF, cursor: Cursor, texto: string): void => {
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  const linhas = doc.splitTextToSize(texto, LARGURA_UTIL) as string[];
  garantirEspaco(doc, cursor, linhas.length * ENTRELINHA);
  doc.text(linhas, MARGEM, cursor.y);
  cursor.y += linhas.length * ENTRELINHA;
};

const linhaPautada = (doc: jsPDF, cursor: Cursor, texto: string): void => {
  garantirEspaco(doc, cursor, ENTRELINHA);
  if (texto) doc.text(texto, MARGEM, cursor.y);
  doc.setDrawColor(120);
  doc.line(MARGEM, cursor.y + 1.5, LARGURA_PAGINA - MARGEM, cursor.y + 1.5);
  cursor.y += ENTRELINHA;
};

const escreverBloco = (doc: jsPDF, cursor: Cursor, titulo: string, resposta: string): void => {
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  const linhasTitulo = doc.splitTextToSize(titulo, LARGURA_UTIL) as string[];
  garantirEspaco(doc, cursor, linhasTitulo.length * 5.5 + ENTRELINHA);
  doc.text(linhasTitulo, MARGEM, cursor.y);
  cursor.y += linhasTitulo.length * 5.5 + 2;

  doc.setFont('helvetica', 'normal');
  const linhasResposta = doc.splitTextToSize(resposta || '', LARGURA_UTIL) as string[];
  for (const linha of linhasResposta) {
    linhaPautada(doc, cursor, linha);
  }
  linhaPautada(doc, cursor, '');
  cursor.y += 4;
};

function montarDocumento(dados: DadosFichaPdf): jsPDF {
  const { nome, nomeEscola, ficha, prioridade, motivoPrioridade } = dados;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const dataBase = ficha.dataEncaminhamento || new Date().toISOString().slice(0, 10);
  const anoFicha = /^\d{4}/.test(dataBase) ? dataBase.slice(0, 4) : `${new Date().getFullYear()}`;
  const cursor: Cursor = { y: desenharCabecalho(doc) };

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(`FICHA DE ENCAMINHAMENTO ${anoFicha}`, LARGURA_PAGINA / 2, cursor.y, { align: 'center' });
  doc.text('ESCOLAS E CMEIS MUNICIPAIS', LARGURA_PAGINA / 2, cursor.y + 6, { align: 'center' });
  doc.text('FONOAUDIOLOGIA/ PSICOLOGIA', LARGURA_PAGINA / 2, cursor.y + 12, { align: 'center' });
  cursor.y += 22;

  escreverLinha(doc, cursor, `Nome: ${nome}`);
  escreverLinha(
    doc,
    cursor,
    `CGM: ${ficha.cgm}        DN: ${formatarDataPtBr(ficha.dataNascimento)}        Idade: ${calcularIdade(ficha.dataNascimento)}        Sexo: ${ficha.sexo}`,
  );
  escreverLinha(
    doc,
    cursor,
    `Ano/Série: ${ficha.anoSerie}        Turma: ${ficha.turma}        Período: ${ficha.periodo}`,
  );
  escreverLinha(doc, cursor, 'Filiação:');
  escreverLinha(doc, cursor, `Mãe: ${ficha.mae}`);
  escreverLinha(doc, cursor, `Pai: ${ficha.pai}`);
  escreverLinha(doc, cursor, `Endereço: ${ficha.endereco}`);
  escreverLinha(doc, cursor, `Telefone (watts): ${ficha.telefone}`);
  escreverLinha(doc, cursor, `Escola Municipal: ${nomeEscola}`);
  escreverLinha(doc, cursor, `Data do Encaminhamento: ${formatarDataPtBr(ficha.dataEncaminhamento)}`);

  if (prioridade) {
    cursor.y += 2;
    escreverLinha(doc, cursor, `Prioridade: ${prioridade}`);
    if (motivoPrioridade) {
      escreverBloco(doc, cursor, 'Motivo da prioridade:', motivoPrioridade);
    }
  }

  cursor.y += 2;
  escreverBloco(doc, cursor, 'Síntese da demanda (Queixa ou motivo principal)', ficha.sintese);

  garantirEspaco(doc, cursor, 14);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('DIFICULDADES APRESENTADAS PELO ALUNO', LARGURA_PAGINA / 2, cursor.y + 2, {
    align: 'center',
  });
  cursor.y += 12;

  escreverBloco(
    doc,
    cursor,
    '1. Descreva seu aluno e quais dificuldades ele apresenta (cognitivas, emocionais, sociais, comportamentais, de comunicação e alimentares).',
    ficha.pergunta1,
  );
  escreverBloco(
    doc,
    cursor,
    '2. Já foi estabelecido contato com os pais ou responsáveis para discutir as dificuldades apresentadas pelo(a) aluno(a)? Houve envolvimento da família e entendimento das dificuldades enfrentadas pela criança?',
    ficha.pergunta2,
  );
  escreverBloco(
    doc,
    cursor,
    '3. Quais são os pontos positivos que a criança apresenta, tanto no contexto escolar quanto no âmbito familiar?',
    ficha.pergunta3,
  );
  escreverBloco(
    doc,
    cursor,
    '4. Quais ações foram realizadas pelo professor, pelos pais/responsáveis e pela equipe pedagógica da escola para melhorar ou amenizar as dificuldades da criança?',
    ficha.pergunta4,
  );
  escreverBloco(
    doc,
    cursor,
    '5. Qual profissional é necessário neste momento para a criança? (Psicólogo ou Fonoaudiólogo).',
    ficha.pergunta5,
  );

  cursor.y += 2;
  garantirEspaco(doc, cursor, 26);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('OBS: Anexar neste encaminhamento:', MARGEM, cursor.y);
  cursor.y += 6;
  doc.text('•  Cópia da Certidão de Nascimento do aluno (obrigatório)', MARGEM + 4, cursor.y);
  cursor.y += 6;
  doc.text('•  Laudo ou documento médico, caso tenha.', MARGEM + 4, cursor.y);
  cursor.y += 10;

  garantirEspaco(doc, cursor, 36);
  doc.text('IMPORTANTE:', MARGEM, cursor.y);
  cursor.y += 6;
  const avisos = [
    '•  Pais e/ou responsáveis deverão rubricar todas as vias do encaminhamento.',
    '•  Preencher e assinar todos os Professores que participaram do encaminhamento da criança.',
    '•  Assinatura dos pais ou responsáveis é obrigatória.',
    '•  Se houver mais de um responsável pelo encaminhamento, inserir no encaminhamento.',
  ];
  for (const aviso of avisos) {
    const linhas = doc.splitTextToSize(aviso, LARGURA_UTIL - 4) as string[];
    garantirEspaco(doc, cursor, linhas.length * 5.5);
    doc.text(linhas, MARGEM + 4, cursor.y);
    cursor.y += linhas.length * 5.5 + 1;
  }
  cursor.y += 8;

  garantirEspaco(doc, cursor, 76);
  doc.setFont('helvetica', 'bold');
  doc.text('Responsáveis pelo Encaminhamento:', MARGEM, cursor.y);
  cursor.y += 8;
  doc.setFont('helvetica', 'normal');
  const responsaveis = [
    ['Professor (a):', ficha.respProfessor],
    ['Diretor (a):', ficha.respDiretor],
    ['Coordenador (a):', ficha.respCoordenador],
    ['Psicopedagogo (a):', ficha.respPsicopedagogo],
  ];
  for (const [rotulo, valor] of responsaveis) {
    linhaPautada(doc, cursor, `${rotulo} ${valor}`.trim());
    cursor.y += 2;
  }
  cursor.y += 2;
  linhaPautada(doc, cursor, 'Assinatura dos pais ou responsáveis:');
  cursor.y += 12;

  garantirEspaco(doc, cursor, 10);
  const [ano, mes, dia] = /^\d{4}-\d{2}-\d{2}$/.test(dataBase)
    ? dataBase.split('-')
    : [`${new Date().getFullYear()}`, '', ''];
  const nomesMeses = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const nomeMes = mes ? nomesMeses[Number(mes) - 1] : '____________';
  doc.text(`Santa Helena, ${dia || '____'} de ${nomeMes} de ${ano}.`, LARGURA_PAGINA - MARGEM, cursor.y, { align: 'right' });

  desenharRodape(doc);
  return doc;
}

export function gerarFichaEncaminhamentoPdf(dados: DadosFichaPdf): void {
  montarDocumento(dados).save(`Ficha_Encaminhamento_${dados.nome.replace(/\s+/g, '_')}.pdf`);
}

export function visualizarFichaEncaminhamentoPdf(dados: DadosFichaPdf): void {
  const url = montarDocumento(dados).output('bloburl');
  window.open(url, '_blank', 'noopener');
}
