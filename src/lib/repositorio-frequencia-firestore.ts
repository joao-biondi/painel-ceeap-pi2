import {
  collection,
  doc,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  type DocumentData,
  type DocumentReference,
  type Firestore,
} from 'firebase/firestore';
import type { PapelUsuario, RegistroFrequencia } from '../types/dominio';
import type { DadosCriacao, Repositorio } from './contrato';

export interface RepositorioFrequenciaFirestoreOptions {
  db: Firestore;
  orgId: string;
  papel: PapelUsuario;
  profissionalId?: string | null;
}

export function criarRepositorioFrequenciaFirestore({
  db,
  orgId,
  papel,
  profissionalId = null,
}: RepositorioFrequenciaFirestoreOptions): Repositorio<RegistroFrequencia> {
  const referencias = new Map<string, DocumentReference<DocumentData>>();

  const observar = (
    arquivado: boolean,
    aoMudar: (itens: RegistroFrequencia[]) => void,
    aoFalhar: (erro: Error) => void,
  ) => {
    const porId = new Map<string, RegistroFrequencia>();
    const notificar = () => aoMudar([...porId.values()]);
    const filtroArquivado = where('arquivadoEm', arquivado ? '!=' : '==', null);

    if (papel === 'profissional' && !profissionalId) {
      aoMudar([]);
      return () => {};
    }

    const inscricoes = new Map<string, () => void>();
    const registrosPorAluno = new Map<string, Map<string, RegistroFrequencia>>();
    const todosAlunos = collection(db, 'orgs', orgId, 'alunos');
    const alunosQuery = papel === 'profissional'
      ? query(todosAlunos, where('profissionalIds', 'array-contains', profissionalId))
      : todosAlunos;
    const cancelarAlunos = onSnapshot(
      alunosQuery,
      (snapshot) => {
        const idsAtuais = new Set(snapshot.docs.map((aluno) => aluno.id));
        for (const [alunoId, cancelar] of inscricoes) {
          if (idsAtuais.has(alunoId)) continue;
          cancelar();
          inscricoes.delete(alunoId);
          registrosPorAluno.delete(alunoId);
        }
        for (const alunoId of idsAtuais) {
          if (inscricoes.has(alunoId)) continue;
          const frequencia = query(
            collection(db, 'orgs', orgId, 'alunos', alunoId, 'frequencia'),
            filtroArquivado,
          );
          const cancelar = onSnapshot(
            frequencia,
            (frequencias) => {
              const registros = new Map<string, RegistroFrequencia>();
              for (const registro of frequencias.docs) {
                const dados = { id: registro.id, ...registro.data() } as RegistroFrequencia;
                registros.set(registro.id, dados);
                referencias.set(registro.id, registro.ref);
              }
              registrosPorAluno.set(alunoId, registros);
              porId.clear();
              for (const alunoRegistros of registrosPorAluno.values()) {
                for (const [id, dados] of alunoRegistros) porId.set(id, dados);
              }
              notificar();
            },
            (erro) => aoFalhar(erro as Error),
          );
          inscricoes.set(alunoId, cancelar);
        }
        notificar();
      },
      (erro) => aoFalhar(erro as Error),
    );

    return () => {
      cancelarAlunos();
      inscricoes.forEach((cancelar) => cancelar());
      inscricoes.clear();
    };
  };

  return {
    observar(aoMudar, aoFalhar) {
      return observar(false, aoMudar, aoFalhar);
    },

    observarArquivados(aoMudar, aoFalhar) {
      return observar(true, aoMudar, aoFalhar);
    },

    async criar(dados: DadosCriacao<RegistroFrequencia>) {
      const alunoId = dados.alunoId;
      const referencia = doc(collection(db, 'orgs', orgId, 'alunos', alunoId, 'frequencia'));
      const criadoEm = new Date().toISOString();
      await setDoc(referencia, {
        ...dados,
        scope: 'student-frequency',
        orgId,
        criadoEm,
        arquivadoEm: null,
      } as DocumentData);
      referencias.set(referencia.id, referencia);
      return referencia.id;
    },

    async atualizar(id, dados) {
      const referencia = referencias.get(id);
      if (!referencia) throw new Error('Frequência não encontrada na sessão atual.');
      const { alunoId: _alunoId, orgId: _orgId, scope: _scope, ...alteracoes } = dados;
      await updateDoc(referencia, alteracoes as DocumentData);
    },

    async arquivar(id) {
      const referencia = referencias.get(id);
      if (!referencia) throw new Error('Frequência não encontrada na sessão atual.');
      await updateDoc(referencia, { arquivadoEm: new Date().toISOString() });
    },

    async desarquivar(id) {
      const referencia = referencias.get(id);
      if (!referencia) throw new Error('Frequência não encontrada na sessão atual.');
      await updateDoc(referencia, { arquivadoEm: null });
    },
  };
}
