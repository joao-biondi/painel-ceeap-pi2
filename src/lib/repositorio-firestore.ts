import {
  addDoc,
  collection,
  doc,
  onSnapshot,
  query,
  updateDoc,
  where,
  type DocumentData,
} from 'firebase/firestore';
import { obterDb, obterOrgId } from './firebase';
import type { DocumentoBase } from '../types/dominio';
import type { DadosCriacao, Repositorio } from './contrato';

export interface RestricaoArrayContains {
  campo: string;
  valor: string;
}

export function criarRepositorioFirestore<T extends DocumentoBase>(
  nomeColecao: string,
  restricao?: RestricaoArrayContains,
): Repositorio<T> {
  const referenciaColecao = () => collection(obterDb(), 'orgs', obterOrgId(), nomeColecao);

  const observarComFiltro = (
    arquivado: boolean,
    aoMudar: (itens: T[]) => void,
    aoFalhar: (erro: Error) => void,
  ) => {
    const consulta = restricao
      ? query(referenciaColecao(), where(restricao.campo, 'array-contains', restricao.valor))
      : query(referenciaColecao(), where('arquivadoEm', arquivado ? '!=' : '==', null));
    return onSnapshot(
      consulta,
      (snapshot) => {
        const itens = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as T);
        const filtrados = restricao
          ? itens.filter((it) => (arquivado ? it.arquivadoEm != null : it.arquivadoEm == null))
          : itens;
        aoMudar(filtrados);
      },
      (erro) => aoFalhar(erro),
    );
  };

  return {
    observar(aoMudar, aoFalhar) {
      return observarComFiltro(false, aoMudar, aoFalhar);
    },

    observarArquivados(aoMudar, aoFalhar) {
      return observarComFiltro(true, aoMudar, aoFalhar);
    },

    async criar(dados: DadosCriacao<T>) {
      const documento = {
        ...dados,
        criadoEm: new Date().toISOString(),
        arquivadoEm: null,
      };
      const referencia = await addDoc(referenciaColecao(), documento as DocumentData);
      return referencia.id;
    },

    async atualizar(id, dados) {
      await updateDoc(doc(obterDb(), 'orgs', obterOrgId(), nomeColecao, id), dados as DocumentData);
    },

    async arquivar(id) {
      await updateDoc(doc(obterDb(), 'orgs', obterOrgId(), nomeColecao, id), {
        arquivadoEm: new Date().toISOString(),
      });
    },

    async desarquivar(id) {
      await updateDoc(doc(obterDb(), 'orgs', obterOrgId(), nomeColecao, id), {
        arquivadoEm: null,
      });
    },
  };
}
