import type {
  Aluno,
  Atividade,
  DocumentoBase,
  Instituicao,
  Profissional,
  RegistroFrequencia,
  RegistroHistorico,
} from '../types/dominio';
import type { Repositorio } from './contrato';
import { firestoreConfigurado } from './config-firebase';
import { criarRepositorioLocal } from './repositorio-local';

export const usandoFirestore = firestoreConfigurado();

const carregarModuloFirestore = () => import('./repositorio-firestore');

interface RestricaoArrayContains {
  campo: string;
  valor: string;
}

function criarRepositorioFirestoreLazy<T extends DocumentoBase>(
  nomeColecao: string,
  restricao?: RestricaoArrayContains,
): Repositorio<T> {
  const repositorioPronto = carregarModuloFirestore().then((modulo) =>
    modulo.criarRepositorioFirestore<T>(nomeColecao, restricao),
  );

  const observarLazy =
    (escolherMetodo: (repositorio: Repositorio<T>) => Repositorio<T>['observar']) =>
    (aoMudar: (itens: T[]) => void, aoFalhar: (erro: Error) => void) => {
      let cancelado = false;
      let cancelarReal: (() => void) | null = null;
      repositorioPronto
        .then((repositorio) => {
          if (cancelado) return;
          cancelarReal = escolherMetodo(repositorio)(aoMudar, aoFalhar);
        })
        .catch((erro: Error) => {
          if (!cancelado) aoFalhar(erro);
        });
      return () => {
        cancelado = true;
        cancelarReal?.();
      };
    };

  return {
    observar: observarLazy((r) => r.observar.bind(r)),
    observarArquivados: observarLazy((r) => r.observarArquivados.bind(r)),

    async criar(dados) {
      const repositorio = await repositorioPronto;
      return repositorio.criar(dados);
    },

    async atualizar(id, dados) {
      const repositorio = await repositorioPronto;
      return repositorio.atualizar(id, dados);
    },

    async arquivar(id) {
      const repositorio = await repositorioPronto;
      return repositorio.arquivar(id);
    },

    async desarquivar(id) {
      const repositorio = await repositorioPronto;
      return repositorio.desarquivar(id);
    },
  };
}

function criarRepositorio<T extends DocumentoBase>(nomeColecao: string): Repositorio<T> {
  return usandoFirestore
    ? criarRepositorioFirestoreLazy<T>(nomeColecao)
    : criarRepositorioLocal<T>(nomeColecao);
}

export const repositorioAlunos = criarRepositorio<Aluno>('alunos');

export function repositorioAlunosDoProfissional(profissionalId: string): Repositorio<Aluno> {
  return usandoFirestore
    ? criarRepositorioFirestoreLazy<Aluno>('alunos', { campo: 'profissionalIds', valor: profissionalId })
    : repositorioAlunos;
}

const erroSemVinculo = () => Promise.reject(new Error('Perfil de profissional sem profissional vinculado.'));

export const repositorioAlunosVazio: Repositorio<Aluno> = {
  observar: (aoMudar) => {
    aoMudar([]);
    return () => {};
  },
  observarArquivados: (aoMudar) => {
    aoMudar([]);
    return () => {};
  },
  criar: erroSemVinculo,
  atualizar: erroSemVinculo,
  arquivar: erroSemVinculo,
  desarquivar: erroSemVinculo,
};
export const repositorioInstituicoes = criarRepositorio<Instituicao>('instituicoes');
export const repositorioProfissionais = criarRepositorio<Profissional>('profissionais');
export const repositorioAtividades = criarRepositorio<Atividade>('atividades');
export const repositorioFrequencia = criarRepositorio<RegistroFrequencia>('frequencia');
export const repositorioHistorico = criarRepositorio<RegistroHistorico>('historico');

export type { DadosCriacao, Repositorio } from './contrato';
