import { LIMITE_FICHA_ASSINADA_KB, type FichaAssinada } from '../types/dominio';

export class ErroFichaAssinada extends Error {}

export function lerFichaAssinada(arquivo: File): Promise<FichaAssinada> {
  if (arquivo.type !== 'application/pdf') {
    return Promise.reject(new ErroFichaAssinada('Envie um arquivo PDF.'));
  }
  if (arquivo.size > LIMITE_FICHA_ASSINADA_KB * 1024) {
    return Promise.reject(
      new ErroFichaAssinada(
        `O PDF tem ${Math.round(arquivo.size / 1024)}KB e o limite atual é ${LIMITE_FICHA_ASSINADA_KB}KB. Envie a ficha assinada sem anexos digitalizados (certidão/laudo ficam em papel por enquanto).`,
      ),
    );
  }
  return new Promise((resolver, rejeitar) => {
    const leitor = new FileReader();
    leitor.onload = () =>
      resolver({
        nomeArquivo: arquivo.name,
        dataUrl: String(leitor.result),
        anexadaEm: new Date().toISOString(),
      });
    leitor.onerror = () => rejeitar(new ErroFichaAssinada('Falha ao ler o arquivo.'));
    leitor.readAsDataURL(arquivo);
  });
}

export function baixarFichaAssinada(ficha: FichaAssinada): void {
  const link = document.createElement('a');
  link.href = ficha.dataUrl;
  link.download = ficha.nomeArquivo;
  link.click();
}
