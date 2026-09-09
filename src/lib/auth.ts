export interface UsuarioSessao {
  uid: string;
  email: string | null;
  nome: string | null;
  anonimo: boolean;
}

const DOMINIO_LOGIN_PADRAO = 'gmail.com';

export function completarEmail(entrada: string): string {
  const valor = entrada.trim();
  if (!valor || valor.includes('@')) return valor;
  return `${valor}@${DOMINIO_LOGIN_PADRAO}`;
}

const carregarAuth = async () => {
  const [{ getAuth }, { obterDb }] = await Promise.all([
    import('firebase/auth'),
    import('./firebase'),
  ]);
  obterDb();
  const auth = getAuth();
  auth.languageCode = 'pt-BR';
  return auth;
};

export async function entrar(email: string, senha: string): Promise<void> {
  const [{ signInWithEmailAndPassword }, auth] = await Promise.all([
    import('firebase/auth'),
    carregarAuth(),
  ]);
  await signInWithEmailAndPassword(auth, completarEmail(email), senha);
}

export async function redefinirSenha(email: string): Promise<void> {
  const [{ sendPasswordResetEmail }, auth] = await Promise.all([
    import('firebase/auth'),
    carregarAuth(),
  ]);
  await sendPasswordResetEmail(auth, completarEmail(email));
}

export async function verificarCodigoRedefinicao(oobCode: string): Promise<string> {
  const [{ verifyPasswordResetCode }, auth] = await Promise.all([
    import('firebase/auth'),
    carregarAuth(),
  ]);
  return verifyPasswordResetCode(auth, oobCode);
}

export async function confirmarRedefinicao(oobCode: string, novaSenha: string): Promise<void> {
  const [{ confirmPasswordReset }, auth] = await Promise.all([
    import('firebase/auth'),
    carregarAuth(),
  ]);
  await confirmPasswordReset(auth, oobCode, novaSenha);
}

export async function entrarAnonimo(): Promise<void> {
  const [{ signInAnonymously }, auth] = await Promise.all([
    import('firebase/auth'),
    carregarAuth(),
  ]);
  if (auth.currentUser) return;
  await signInAnonymously(auth);
}

export async function sair(): Promise<void> {
  const [{ signOut }, auth] = await Promise.all([import('firebase/auth'), carregarAuth()]);
  await signOut(auth);
}

export function observarSessao(
  aoMudar: (usuario: UsuarioSessao | null) => void,
): () => void {
  let cancelado = false;
  let cancelarReal: (() => void) | null = null;

  (async () => {
    const [{ onAuthStateChanged }, auth] = await Promise.all([
      import('firebase/auth'),
      carregarAuth(),
    ]);
    if (cancelado) return;
    cancelarReal = onAuthStateChanged(auth, (usuario) => {
      aoMudar(
        usuario
          ? { uid: usuario.uid, email: usuario.email, nome: usuario.displayName, anonimo: usuario.isAnonymous }
          : null,
      );
    });
  })();

  return () => {
    cancelado = true;
    cancelarReal?.();
  };
}
