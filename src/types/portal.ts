import type { FichaEncaminhamento } from './dominio';

export interface EnvioPortal {
  nome: string;
  instituicaoId: string;
  necessidadeFono: boolean;
  necessidadePsi: boolean;
  necessidadeMulti: boolean;
  observacoes: string;
  ficha: FichaEncaminhamento;
  prioridade: string;
  motivoPrioridade: string;
  enviadoPor: string | null;
}
