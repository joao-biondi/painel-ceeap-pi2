import * as XLSX from 'xlsx';
import { describe, expect, it } from 'vitest';
import { lerArquivoComoTexto } from './importacao';

describe('lerArquivoComoTexto', () => {
  it('converte as planilhas xlsx em texto CSV', async () => {
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(
      workbook,
      XLSX.utils.aoa_to_sheet([['Nome'], ['Aluna Demo']]),
      'Encaminhamentos',
    );
    XLSX.utils.book_append_sheet(
      workbook,
      XLSX.utils.aoa_to_sheet([['Escola'], ['Escola Demonstração']]),
      'Escolas',
    );

    const arquivo = new File(
      [XLSX.write(workbook, { bookType: 'xlsx', type: 'array' })],
      'demo.xlsx',
      { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' },
    );

    const texto = await lerArquivoComoTexto(arquivo);

    expect(texto).toContain('Aluna Demo');
    expect(texto).toContain('Escola Demonstração');
  });
});
