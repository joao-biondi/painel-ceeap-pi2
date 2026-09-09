import { useEffect, useState } from 'react';

export const ATRASO_AUTO_SAVE_MS = 300;

export function useDebounce<T>(valor: T, atrasoMs: number = ATRASO_AUTO_SAVE_MS): T {
  const [valorComAtraso, setValorComAtraso] = useState<T>(valor);

  useEffect(() => {
    const temporizador = setTimeout(() => setValorComAtraso(valor), atrasoMs);
    return () => clearTimeout(temporizador);
  }, [valor, atrasoMs]);

  return valorComAtraso;
}
