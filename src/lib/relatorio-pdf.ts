import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable/es';
import type { Aluno, Instituicao, RegistroFrequencia } from '../types/dominio';
import {
  calcularEstatisticas,
  contarPorInstituicao,
  formatarAreas,
  formatarEstadoAgrupado,
  ordenarPorNome,
} from './alunos-util';
import {
  descreverRegistro,
  formatarDataBr,
  registrosDoAlunoNoPeriodo,
} from './frequencia-util';

export type TipoRelatorio = 'detailed_general' | 'detailed_grouped';

interface DadosRelatorio {
  alunos: Aluno[];
  instituicoes: Instituicao[];
  nomeProfissionalPorId: Map<string, string>;
}

const nomeProfissional = (dados: DadosRelatorio, aluno: Aluno): string =>
  aluno.profissionalIds
    .map((id) => dados.nomeProfissionalPorId.get(id))
    .filter(Boolean)
    .join(', ') || '-';

export function gerarRelatorioPdf(tipo: TipoRelatorio, dados: DadosRelatorio): void {
  const { alunos, instituicoes } = dados;
  const stats = calcularEstatisticas(alunos, instituicoes);
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const dataAtual = new Date().toLocaleDateString('pt-BR');

  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.text('Relatório de Fila de Espera - CEEAP', 14, 16);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(`Atualizado em: ${dataAtual}`, 14, 22);
  doc.text(
    `Crianças ativas: ${stats.total}  |  Fono: ${stats.totalFono}  |  Psico: ${stats.totalPsi}  |  Multi: ${stats.totalMulti}`,
    14,
    27,
  );

  let tipoNome = 'Detalhado_Geral';

  if (tipo === 'detailed_grouped') {
    tipoNome = 'Detalhado_Por_Escola';
    const escolas = ordenarPorNome(
      contarPorInstituicao(instituicoes, alunos).filter((i) => i.contagemTotal > 0),
    );

    let startY = 34;
    escolas.forEach((inst) => {
      const alunosDaInstituicao = ordenarPorNome(
        alunos.filter((a) => a.instituicaoId === inst.id),
      );
      if (alunosDaInstituicao.length === 0) return;

      doc.setFontSize(11);
      doc.setFont('helvetica', 'bold');
      if (startY > doc.internal.pageSize.getHeight() - 30) {
        doc.addPage();
        startY = 16;
      }
      doc.text(
        `${inst.nome} (${inst.tipo})  -  Fono: ${inst.contagemFono} | Psico: ${inst.contagemPsi} | Multi: ${inst.contagemMulti} | Total: ${inst.contagemTotal}`,
        14,
        startY,
      );

      autoTable(doc, {
        startY: startY + 3,
        head: [['Nome da Criança', 'Área', 'Estado', 'Profissional', 'Observações']],
        body: alunosDaInstituicao.map((a) => [
          a.nome,
          formatarAreas(a),
          formatarEstadoAgrupado(a),
          nomeProfissional(dados, a),
          a.observacoes || '-',
        ]),
        styles: { fontSize: 8, cellPadding: 1.5, overflow: 'linebreak' },
        headStyles: { fillColor: [71, 85, 105] },
        columnStyles: { 0: { cellWidth: 70 }, 1: { cellWidth: 25 }, 2: { cellWidth: 30 }, 3: { cellWidth: 40 } },
        margin: { left: 14, right: 14 },
      });
      const docComTabela = doc as jsPDF & { lastAutoTable?: { finalY: number } };
      startY = (docComTabela.lastAutoTable?.finalY ?? startY) + 10;
    });
  } else {
    const alunosOrdenados = ordenarPorNome(alunos);
    const nomeInstPorId = new Map(instituicoes.map((i) => [i.id, i.nome]));
    autoTable(doc, {
      startY: 34,
      head: [['Nome da Criança', 'Instituição', 'Área', 'Estado', 'Profissional', 'Observações']],
      body: alunosOrdenados.map((a) => [
        a.nome,
        nomeInstPorId.get(a.instituicaoId) || 'Desconhecida',
        formatarAreas(a),
        formatarEstadoAgrupado(a),
        nomeProfissional(dados, a),
        a.observacoes || '-',
      ]),
      styles: { fontSize: 8, cellPadding: 1.5, overflow: 'linebreak' },
      headStyles: { fillColor: [71, 85, 105] },
      margin: { left: 14, right: 14 },
    });
  }

  doc.save(`Relatorio_CEEAP_${tipoNome}_${dataAtual.replace(/\//g, '-')}.pdf`);
}

interface DadosRelatorioFrequencia extends DadosRelatorio {
  registros: RegistroFrequencia[];
  inicio: string;
  fim: string;
}

export function gerarRelatorioFrequenciaPdf(dados: DadosRelatorioFrequencia): void {
  const { alunos, instituicoes, registros, inicio, fim } = dados;
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const dataAtual = new Date().toLocaleDateString('pt-BR');

  const registrosPorAluno = new Map<string, RegistroFrequencia[]>();
  alunos.forEach((a) => {
    const doAluno = registrosDoAlunoNoPeriodo(registros, a.id, inicio, fim);
    if (doAluno.length > 0) registrosPorAluno.set(a.id, doAluno);
  });

  const totalPresencas = [...registrosPorAluno.values()].flat().filter((r) => r.presente).length;
  const totalLancamentos = [...registrosPorAluno.values()].flat().length;

  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.text('Relatório de Frequência - CEEAP', 14, 16);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(`Período: ${formatarDataBr(inicio)} a ${formatarDataBr(fim)}  |  Gerado em: ${dataAtual}`, 14, 22);
  doc.text(
    `Lançamentos: ${totalLancamentos}  |  Presenças: ${totalPresencas}  |  Ausências: ${totalLancamentos - totalPresencas}`,
    14,
    27,
  );

  const escolas = ordenarPorNome(
    instituicoes.filter((inst) =>
      alunos.some((a) => a.instituicaoId === inst.id && registrosPorAluno.has(a.id)),
    ),
  );

  let startY = 34;
  escolas.forEach((inst) => {
    const alunosDaInstituicao = ordenarPorNome(
      alunos.filter((a) => a.instituicaoId === inst.id && registrosPorAluno.has(a.id)),
    );

    const linhas = alunosDaInstituicao.flatMap((a) => {
      const doAluno = registrosPorAluno.get(a.id) ?? [];
      return doAluno.map((r, indice) => [
        indice === 0 ? a.nome : '',
        formatarDataBr(r.data),
        descreverRegistro(r),
        (r.profissionalId && dados.nomeProfissionalPorId.get(r.profissionalId)) || '-',
        r.observacao || '-',
      ]);
    });

    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    if (startY > doc.internal.pageSize.getHeight() - 30) {
      doc.addPage();
      startY = 16;
    }
    doc.text(`${inst.nome} (${inst.tipo})  -  Alunos com lançamento: ${alunosDaInstituicao.length}`, 14, startY);

    autoTable(doc, {
      startY: startY + 3,
      head: [['Nome da Criança', 'Data', 'Registro', 'Técnico', 'Observações']],
      body: linhas,
      styles: { fontSize: 8, cellPadding: 1.5, overflow: 'linebreak' },
      headStyles: { fillColor: [71, 85, 105] },
      columnStyles: { 0: { cellWidth: 70 }, 1: { cellWidth: 25 }, 2: { cellWidth: 45 }, 3: { cellWidth: 40 } },
      margin: { left: 14, right: 14 },
    });
    const docComTabela = doc as jsPDF & { lastAutoTable?: { finalY: number } };
    startY = (docComTabela.lastAutoTable?.finalY ?? startY) + 10;
  });

  if (escolas.length === 0) {
    doc.setFontSize(11);
    doc.setFont('helvetica', 'normal');
    doc.text('Nenhum lançamento de frequência no período selecionado.', 14, 40);
  }

  doc.save(`Relatorio_CEEAP_Frequencia_${formatarDataBr(inicio).replace(/\//g, '-')}_a_${formatarDataBr(fim).replace(/\//g, '-')}.pdf`);
}
