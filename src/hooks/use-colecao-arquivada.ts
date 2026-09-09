import { useEffect, useState } from 'react';
import type { DocumentoBase } from '../types/dominio';
import type { Repositorio } from '../lib/contrato';
import type { EstadoColecao } from './use-colecao';

export function useColecaoArquivada<T extends DocumentoBase>(
  repositorio: Repositorio<T>,
  habilitado = true,
): EstadoColecao<T> {
  const [itens, setItens] = useState<T[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<Error | null>(null);

  useEffect(() => {
    setErro(null);
    if (!habilitado) {
      setItens([]);
      setCarregando(true);
      return;
    }
    setCarregando(true);
    const cancelar = repositorio.observarArquivados(
      (novosItens) => {
        setItens(novosItens);
        setCarregando(false);
        setErro(null);
      },
      (falha) => {
        setErro(falha);
        setCarregando(false);
      },
    );
    return cancelar;
  }, [repositorio, habilitado]);

  return { itens, carregando, erro };
}
