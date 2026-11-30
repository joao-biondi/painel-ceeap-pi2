import {
  collection,
  doc,
  onSnapshot,
  query,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
  type Firestore,
} from 'firebase/firestore';
import type { Aluno, FichaAluno, PapelUsuario } from '../types/dominio';
import type { DadosCriacao, Repositorio } from './contrato';
import { separarDadosAluno } from './alunos-dados';

const FICHA_VAZIA: FichaAluno = {
  observacoes: '',
  enviadoPor: null,
  prioridade: null,
  motivoPrioridade: null,
  motivoArquivamento: null,
  ficha: null,
  fichaAssinada: null,
  telefone: null,
  portalTokenHash: null,
};

export interface RepositorioAlunosFirestoreOptions {
  db: Firestore;
  orgId: string;
  papel: PapelUsuario;
  profissionalId?: string | null;
}

export function criarRepositorioAlunosFirestore({
  db,
  orgId,
  papel,
  profissionalId = null,
}: RepositorioAlunosFirestoreOptions): Repositorio<Aluno> {
  const alunos = collection(db, 'orgs', orgId, 'alunos');
  const alunoRef = (id: string) => doc(db, 'orgs', orgId, 'alunos', id);
  const fichaRef = (id: string) => doc(db, 'orgs', orgId, 'fichas', id);

  const observar = (
    arquivado: boolean,
    aoMudar: (itens: Aluno[]) => void,
    aoFalhar: (erro: Error) => void,
  ) => {
    if (papel === 'profissional' && !profissionalId) {
      aoMudar([]);
      return () => {};
    }

    const consulta = papel === 'profissional'
      ? query(alunos, where('profissionalIds', 'array-contains', profissionalId))
      : query(alunos, where('arquivadoEm', arquivado ? '!=' : '==', null));

    return onSnapshot(
      consulta,
      (snapshot) => {
        const itens = snapshot.docs
          .map((snapshotDoc) => ({
            id: snapshotDoc.id,
            ...FICHA_VAZIA,
            ...snapshotDoc.data(),
          }) as Aluno)
          .filter((aluno) => (aluno.arquivadoEm != null) === arquivado);
        aoMudar(itens);
      },
      (erro) => aoFalhar(erro as Error),
    );
  };

  return {
    observar(aoMudar, aoFalhar) {
      return observar(false, aoMudar, aoFalhar);
    },

    observarArquivados(aoMudar, aoFalhar) {
      return observar(true, aoMudar, aoFalhar);
    },

    async criar(dados: DadosCriacao<Aluno>) {
      const referencia = doc(alunos);
      const { operacional, ficha } = separarDadosAluno(dados);
      const criadoEm = new Date().toISOString();
      const batch = writeBatch(db);
      batch.set(referencia, {
        ...operacional,
        criadoEm,
        arquivadoEm: null,
      } as DocumentData);
      batch.set(fichaRef(referencia.id), {
        ...FICHA_VAZIA,
        ...ficha,
        criadoEm,
      } as DocumentData);
      await batch.commit();
      return referencia.id;
    },

    async atualizar(id, dados) {
      const { operacional, ficha } = separarDadosAluno(dados);
      const camposOperacionais = { ...operacional } as Record<string, unknown>;
      if (papel === 'profissional' && profissionalId && operacional.agendaPorProfissional) {
        const agendaPropria = operacional.agendaPorProfissional[profissionalId];
        delete camposOperacionais.agendaPorProfissional;
        if (agendaPropria) camposOperacionais[`agendaPorProfissional.${profissionalId}`] = agendaPropria;
      }

      if (Object.keys(camposOperacionais).length === 0 && Object.keys(ficha).length === 0) return;

      const batch = writeBatch(db);
      if (Object.keys(camposOperacionais).length > 0) {
        batch.update(alunoRef(id), camposOperacionais as DocumentData);
      }
      if (Object.keys(ficha).length > 0) {
        batch.update(fichaRef(id), ficha as DocumentData);
      }
      await batch.commit();
    },

    async arquivar(id) {
      await updateDoc(alunoRef(id), { arquivadoEm: new Date().toISOString() });
    },

    async desarquivar(id) {
      await updateDoc(alunoRef(id), { arquivadoEm: null });
    },
  };
}
