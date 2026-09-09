import { useCallback, useEffect, useState } from 'react';

const lerParametro = (chave: string, valorPadrao: string): string => {
  const params = new URLSearchParams(window.location.search);
  return params.get(chave) ?? valorPadrao;
};

export function useUrlState(
  chave: string,
  valorPadrao: string,
): [string, (novoValor: string) => void] {
  const [valor, setValor] = useState(() => lerParametro(chave, valorPadrao));

  useEffect(() => {
    const aoNavegar = () => setValor(lerParametro(chave, valorPadrao));
    window.addEventListener('popstate', aoNavegar);
    return () => window.removeEventListener('popstate', aoNavegar);
  }, [chave, valorPadrao]);

  const definirValor = useCallback(
    (novoValor: string) => {
      const params = new URLSearchParams(window.location.search);
      if (novoValor === valorPadrao) {
        params.delete(chave);
      } else {
        params.set(chave, novoValor);
      }
      const query = params.toString();
      const novaUrl = query ? `${window.location.pathname}?${query}` : window.location.pathname;
      window.history.replaceState(null, '', novaUrl);
      setValor(novoValor);
    },
    [chave, valorPadrao],
  );

  return [valor, definirValor];
}
