import type { DocumentoBase } from '../types/dominio';
import type { DadosCriacao, Repositorio } from './contrato';

const genId = () => `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;

const lerColecao = <T,>(chave: string): T[] => {
  try {
    const bruto = localStorage.getItem(chave);
    return bruto ? (JSON.parse(bruto) as T[]) : [];
  } catch {
    return [];
  }
};

export function criarRepositorioLocal<T extends DocumentoBase>(
  nomeColecao: string,
): Repositorio<T> {
  const chave = `ceeap_${nomeColecao}`;
  const ouvintesAtivos = new Set<(itens: T[]) => void>();
  const ouvintesArquivados = new Set<(itens: T[]) => void>();

  const notificar = () => {
    const todos = lerColecao<T>(chave);
    const ativos = todos.filter((item) => item.arquivadoEm === null);
    const arquivados = todos.filter((item) => item.arquivadoEm !== null);
    ouvintesAtivos.forEach((ouvinte) => ouvinte(ativos));
    ouvintesArquivados.forEach((ouvinte) => ouvinte(arquivados));
  };

  const gravar = (itens: T[]) => {
    localStorage.setItem(chave, JSON.stringify(itens));
    notificar();
  };

  return {
    observar(aoMudar) {
      ouvintesAtivos.add(aoMudar);
      aoMudar(lerColecao<T>(chave).filter((item) => item.arquivadoEm === null));
      return () => {
        ouvintesAtivos.delete(aoMudar);
      };
    },

    observarArquivados(aoMudar) {
      ouvintesArquivados.add(aoMudar);
      aoMudar(lerColecao<T>(chave).filter((item) => item.arquivadoEm !== null));
      return () => {
        ouvintesArquivados.delete(aoMudar);
      };
    },

    async criar(dados: DadosCriacao<T>) {
      const novo = {
        ...dados,
        id: genId(),
        criadoEm: new Date().toISOString(),
        arquivadoEm: null,
      } as unknown as T;
      gravar([...lerColecao<T>(chave), novo]);
      return novo.id;
    },

    async atualizar(id, dados) {
      gravar(
        lerColecao<T>(chave).map((item) => (item.id === id ? { ...item, ...dados } : item)),
      );
    },

    async arquivar(id) {
      gravar(
        lerColecao<T>(chave).map((item) =>
          item.id === id ? { ...item, arquivadoEm: new Date().toISOString() } : item,
        ),
      );
    },

    async desarquivar(id) {
      gravar(
        lerColecao<T>(chave).map((item) =>
          item.id === id ? { ...item, arquivadoEm: null } : item,
        ),
      );
    },
  };
}
