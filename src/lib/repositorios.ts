import type {
  Aluno,
  Atividade,
  DocumentoBase,
  Instituicao,
  Profissional,
  RegistroFrequencia,
  RegistroHistorico,
  PapelUsuario,
} from '../types/dominio';
import type { Repositorio } from './contrato';
import { firestoreConfigurado } from './config-firebase';
import { criarRepositorioLocal } from './repositorio-local';
import { obterDb, obterOrgId } from './firebase';
import { criarRepositorioAlunosFirestore } from './repositorio-alunos-firestore';
import { criarRepositorioFrequenciaFirestore } from './repositorio-frequencia-firestore';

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

const repositorioAlunosLocal = criarRepositorioLocal<Aluno>('alunos');

export function criarRepositorioAlunos(papel: PapelUsuario, profissionalId?: string | null): Repositorio<Aluno> {
  return usandoFirestore
    ? criarRepositorioAlunosFirestore({ db: obterDb(), orgId: obterOrgId(), papel, profissionalId })
    : repositorioAlunosLocal;
}

export function repositorioAlunosDoProfissional(profissionalId: string): Repositorio<Aluno> {
  return criarRepositorioAlunos('profissional', profissionalId);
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
const repositorioFrequenciaLocal = criarRepositorioLocal<RegistroFrequencia>('frequencia');

export function criarRepositorioFrequencia(
  papel: PapelUsuario,
  profissionalId?: string | null,
): Repositorio<RegistroFrequencia> {
  return usandoFirestore
    ? criarRepositorioFrequenciaFirestore({ db: obterDb(), orgId: obterOrgId(), papel, profissionalId })
    : repositorioFrequenciaLocal;
}

export const repositorioHistorico = criarRepositorio<RegistroHistorico>('historico');

export type { DadosCriacao, Repositorio } from './contrato';
