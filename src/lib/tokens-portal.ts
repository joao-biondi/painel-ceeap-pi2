import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  setDoc,
  where,
} from 'firebase/firestore';
import { obterDb, obterOrgId } from './firebase';

export interface TokenEscola {
  instituicaoId: string;
  professores: string[];
}

export interface TokenEscolaRegistro extends TokenEscola {
  token: string;
}

function lerProfessores(dados: Record<string, unknown>): string[] {
  if (Array.isArray(dados.professores)) return dados.professores.map((p) => String(p));
  if (dados.nomeProfessor) return [String(dados.nomeProfessor)];
  return [];
}

export async function buscarTokenEscola(token: string): Promise<TokenEscola | null> {
  const referencia = doc(obterDb(), 'orgs', obterOrgId(), 'tokens', token);
  const snapshot = await getDoc(referencia);
  if (!snapshot.exists()) return null;
  const dados = snapshot.data();
  return {
    instituicaoId: String(dados.instituicaoId ?? ''),
    professores: lerProfessores(dados),
  };
}

function gerarToken(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function criarTokenEscola(instituicaoId: string, professores: string[]): Promise<string> {
  const token = gerarToken();
  const referencia = doc(obterDb(), 'orgs', obterOrgId(), 'tokens', token);
  await setDoc(referencia, { instituicaoId, professores });
  return token;
}

export async function atualizarProfessoresToken(token: string, professores: string[]): Promise<void> {
  const referencia = doc(obterDb(), 'orgs', obterOrgId(), 'tokens', token);
  await setDoc(referencia, { professores }, { merge: true });
}

export async function removerToken(token: string): Promise<void> {
  await deleteDoc(doc(obterDb(), 'orgs', obterOrgId(), 'tokens', token));
}

export function observarTokenEscola(
  instituicaoId: string,
  aoMudar: (token: TokenEscolaRegistro | null) => void,
  aoFalhar: (erro: Error) => void,
): () => void {
  const referencia = query(
    collection(obterDb(), 'orgs', obterOrgId(), 'tokens'),
    where('instituicaoId', '==', instituicaoId),
  );
  return onSnapshot(
    referencia,
    (snapshot) => {
      const primeiro = snapshot.docs[0];
      aoMudar(
        primeiro
          ? {
              token: primeiro.id,
              instituicaoId: String(primeiro.data().instituicaoId ?? ''),
              professores: lerProfessores(primeiro.data()),
            }
          : null,
      );
    },
    (erro) => aoFalhar(erro as Error),
  );
}
