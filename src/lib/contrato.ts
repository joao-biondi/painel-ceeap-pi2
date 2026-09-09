import type { DocumentoBase } from '../types/dominio';

export type DadosCriacao<T extends DocumentoBase> = Omit<T, 'id' | 'criadoEm' | 'arquivadoEm'>;

export type CancelarObservacao = () => void;

export interface Repositorio<T extends DocumentoBase> {
  observar(aoMudar: (itens: T[]) => void, aoFalhar: (erro: Error) => void): CancelarObservacao;
  observarArquivados(aoMudar: (itens: T[]) => void, aoFalhar: (erro: Error) => void): CancelarObservacao;
  criar(dados: DadosCriacao<T>): Promise<string>;
  atualizar(id: string, dados: Partial<Omit<T, 'id' | 'criadoEm'>>): Promise<void>;
  arquivar(id: string): Promise<void>;
  desarquivar(id: string): Promise<void>;
}
