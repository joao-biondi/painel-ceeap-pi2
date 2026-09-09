import { doc, getDoc } from 'firebase/firestore';
import { obterDb, obterOrgId } from './firebase';
import { normalizarPapel, type Usuario } from '../types/dominio';

export async function buscarUsuario(uid: string): Promise<Usuario | null> {
  const referencia = doc(obterDb(), 'orgs', obterOrgId(), 'usuarios', uid);
  const snapshot = await getDoc(referencia);
  if (!snapshot.exists()) return null;
  const dados = snapshot.data();
  return {
    uid,
    nome: String(dados.nome ?? ''),
    papel: normalizarPapel(dados.papel),
    profissionalId: dados.profissionalId ? String(dados.profissionalId) : null,
  };
}
