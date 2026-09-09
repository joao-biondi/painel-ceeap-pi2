import { normalizarPapel, type PapelUsuario, type Usuario } from '../types/dominio';

export interface DadosNovoUsuario {
  nome: string;
  email: string;
  senha: string;
  papel: PapelUsuario;
  profissionalId: string | null;
}

function mensagemErroAuth(codigo: string): string {
  switch (codigo) {
    case 'auth/email-already-in-use':
      return 'Já existe uma conta com esse e-mail.';
    case 'auth/invalid-email':
      return 'E-mail inválido.';
    case 'auth/weak-password':
    case 'auth/password-does-not-meet-requirements':
      return 'A senha não atende à política mínima (ao menos 6 caracteres).';
    case 'auth/operation-not-allowed':
      return 'Login por e-mail/senha não está habilitado no Firebase (Authentication → Sign-in method).';
    case 'permission-denied':
    case 'auth/insufficient-permission':
      return 'Sem permissão para gravar o perfil. Confira as Firestore Rules e se sua conta é gestora.';
    default:
      return `Não foi possível criar o acesso${codigo ? ` (${codigo})` : ''}.`;
  }
}

export class ErroCriacaoUsuario extends Error {}

export async function criarUsuarioComLogin(dados: DadosNovoUsuario): Promise<void> {
  const [
    { initializeApp, deleteApp },
    { getAuth, createUserWithEmailAndPassword, updateProfile, signOut },
    { doc, setDoc },
    { obterConfigFirebase, obterDb, obterOrgId },
  ] = await Promise.all([
    import('firebase/app'),
    import('firebase/auth'),
    import('firebase/firestore'),
    import('./firebase'),
  ]);

  const appSecundario = initializeApp(obterConfigFirebase(), `criar-usuario-${Date.now()}`);
  try {
    const authSecundario = getAuth(appSecundario);
    let uid: string;
    try {
      const credencial = await createUserWithEmailAndPassword(
        authSecundario,
        dados.email,
        dados.senha,
      );
      uid = credencial.user.uid;
      await updateProfile(credencial.user, { displayName: dados.nome });
    } catch (erro) {
      console.error('Falha ao criar login do usuário:', erro);
      const codigo = (erro as { code?: string }).code ?? '';
      throw new ErroCriacaoUsuario(mensagemErroAuth(codigo));
    }

    const referencia = doc(obterDb(), 'orgs', obterOrgId(), 'usuarios', uid);
    await setDoc(referencia, {
      nome: dados.nome,
      papel: dados.papel,
      profissionalId: dados.papel === 'profissional' ? dados.profissionalId : null,
    });
    await signOut(authSecundario);
  } finally {
    await deleteApp(appSecundario);
  }
}

export async function removerUsuario(uid: string): Promise<void> {
  const [{ doc, deleteDoc }, { obterDb, obterOrgId }] = await Promise.all([
    import('firebase/firestore'),
    import('./firebase'),
  ]);
  const referencia = doc(obterDb(), 'orgs', obterOrgId(), 'usuarios', uid);
  await deleteDoc(referencia);
}

export function observarUsuarios(
  aoMudar: (usuarios: Usuario[]) => void,
  aoFalhar: (erro: Error) => void,
): () => void {
  let cancelado = false;
  let cancelarReal: (() => void) | null = null;

  (async () => {
    const [{ collection, onSnapshot }, { obterDb, obterOrgId }] = await Promise.all([
      import('firebase/firestore'),
      import('./firebase'),
    ]);
    if (cancelado) return;
    const referencia = collection(obterDb(), 'orgs', obterOrgId(), 'usuarios');
    cancelarReal = onSnapshot(
      referencia,
      (snapshot) => {
        const usuarios: Usuario[] = snapshot.docs.map((documento) => {
          const dados = documento.data();
          return {
            uid: documento.id,
            nome: String(dados.nome ?? ''),
            papel: normalizarPapel(dados.papel),
            profissionalId: dados.profissionalId ? String(dados.profissionalId) : null,
          };
        });
        aoMudar(usuarios);
      },
      (erro) => aoFalhar(erro as Error),
    );
  })();

  return () => {
    cancelado = true;
    cancelarReal?.();
  };
}
