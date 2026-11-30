import { describe, expect, it } from 'vitest';
import { parsePortalReferral, parseSignedPdf } from './portal-schema';

const fichaValida = {
  cgm: 'DEMO-001',
  dataNascimento: '2018-04-10',
  sexo: 'Feminino',
  anoSerie: '2º ano',
  turma: 'A',
  periodo: 'Matutino',
  mae: 'Responsável Demo',
  pai: '',
  endereco: 'Rua de Teste, 1',
  telefone: '(45) 99999-0000',
  dataEncaminhamento: '2026-11-28',
  sintese: 'Texto fictício do encaminhamento.',
  pergunta1: '',
  pergunta2: '',
  pergunta3: '',
  pergunta4: '',
  pergunta5: 'Fonoaudiologia',
  respProfessor: 'Professora Demo',
  respDiretor: 'Diretor Demo',
  respCoordenador: '',
  respPsicopedagogo: '',
};

const encaminhamentoValido = () => ({
  nome: 'Aluna Demo',
  instituicaoId: 'escola-demo',
  necessidadeFono: true,
  necessidadePsi: false,
  necessidadeMulti: false,
  observacoes: fichaValida.sintese,
  ficha: { ...fichaValida },
  prioridade: '',
  motivoPrioridade: '',
  enviadoPor: 'Professora Demo',
});

describe('parsePortalReferral', () => {
  it('aceita um encaminhamento válido com token escolar separado', () => {
    const input = encaminhamentoValido();

    expect(parsePortalReferral(input)).toEqual(input);
  });

  it('recusa propriedades não permitidas', () => {
    expect(() => parsePortalReferral({ ...encaminhamentoValido(), profissionalIds: ['admin'] })).toThrow();
  });

  it('recusa um encaminhamento sem necessidade marcada', () => {
    expect(() =>
      parsePortalReferral({
        ...encaminhamentoValido(),
        necessidadeFono: false,
        necessidadePsi: false,
        necessidadeMulti: false,
      }),
    ).toThrow();
  });

  it('recusa texto de pergunta acima do limite permitido', () => {
    expect(() =>
      parsePortalReferral({
        ...encaminhamentoValido(),
        ficha: { ...fichaValida, pergunta1: 'x'.repeat(4001) },
      }),
    ).toThrow();
  });

  it('recusa observações divergentes da síntese da ficha', () => {
    expect(() =>
      parsePortalReferral({ ...encaminhamentoValido(), observacoes: 'Texto diferente' }),
    ).toThrow();
  });
});

describe('parseSignedPdf', () => {
  it('aceita um PDF pequeno com assinatura PDF no conteúdo', () => {
    expect(
      parseSignedPdf({
        nomeArquivo: 'ficha-demo.pdf',
        dataUrl: 'data:application/pdf;base64,JVBERi0xLjQ=',
      }),
    ).toEqual({
      nomeArquivo: 'ficha-demo.pdf',
      dataUrl: 'data:application/pdf;base64,JVBERi0xLjQ=',
    });
  });

  it('recusa arquivo que não é PDF', () => {
    expect(() =>
      parseSignedPdf({ nomeArquivo: 'ficha.pdf', dataUrl: 'data:text/plain;base64,SGVsbG8=' }),
    ).toThrow();
  });

  it('recusa arquivo acima de 500 KB', () => {
    expect(() =>
      parseSignedPdf({
        nomeArquivo: 'ficha.pdf',
        dataUrl: `data:application/pdf;base64,${'A'.repeat(700_000)}`,
      }),
    ).toThrow();
  });
});
