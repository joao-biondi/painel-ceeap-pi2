import { normalizarPapel, type PapelUsuario, type Usuario } from '../types/dominio';

export interface DadosNovoUsuario {
  nome: string;
  email: string;
  papel: PapelUsuario;
  profissionalId: string | null;
}

export interface ContaAuthCriada {
  uid: string;
  remover: () => Promise<void>;
}

export interface DependenciasGestaoUsuarios {
  criarConta: (email: string, senha: string, nome: string) => Promise<ContaAuthCriada>;
  salvarPerfil: (uid: string, dados: { nome: string; papel: PapelUsuario; profissionalId: string | null }) => Promise<void>;
  removerPerfil: (uid: string) => Promise<void>;
  enviarRedefinicaoSenha: (email: string) => Promise<void>;
}

function mensagemErroAuth(codigo: string): string {
  switch (codigo) {
    case 'auth/email-already-in-use':
      return 'Já existe uma conta com esse e-mail.';
    case 'auth/invalid-email':
      return 'E-mail inválido.';
    case 'auth/weak-password':
    case 'auth/password-does-not-meet-requirements':
      return 'Não foi possível gerar uma credencial inicial compatível com a política de senha.';
    case 'auth/operation-not-allowed':
      return 'Login por e-mail/senha não está habilitado no Firebase (Authentication → Sign-in method).';
    case 'permission-denied':
    case 'auth/insufficient-permission':
      return 'Sem permissão para gravar o perfil. Confira as Firestore Rules e se sua conta é gestora.';
    default:
      return `Não foi possível criar o acesso${codigo ? ` (${codigo})` : ''}.`;
  }
}

export class ErroCriacaoUsuario extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ErroCriacaoUsuario';
  }
}

export function gerarSenhaInicial(): string {
  const bytes = new Uint8Array(32);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export function createUserManagementService(dependencias: DependenciasGestaoUsuarios) {
  return {
    async criarUsuarioComLogin(dados: DadosNovoUsuario): Promise<void> {
      let conta: ContaAuthCriada | null = null;
      try {
        const senhaInicial = gerarSenhaInicial();
        conta = await dependencias.criarConta(dados.email, senhaInicial, dados.nome);
        await dependencias.salvarPerfil(conta.uid, {
          nome: dados.nome,
          papel: dados.papel,
          profissionalId: dados.papel === 'profissional' ? dados.profissionalId : null,
        });
        await dependencias.enviarRedefinicaoSenha(dados.email);
      } catch (erro) {
        if (conta) {
          const resultadoRollback = await Promise.allSettled([
            dependencias.removerPerfil(conta.uid),
            conta.remover(),
          ]);
          const rollbackFalhou = resultadoRollback.some((resultado) => resultado.status === 'rejected');
          throw new ErroCriacaoUsuario(
            rollbackFalhou
              ? 'A criação falhou e a reversão não foi concluída integralmente. Peça à gestão para conferir o usuário e o perfil antes de tentar novamente.'
              : 'A criação foi revertida porque não foi possível salvar o perfil ou enviar o link de redefinição de senha.',
          );
        }

        const codigo = (erro as { code?: string })?.code ?? '';
        throw new ErroCriacaoUsuario(mensagemErroAuth(codigo));
      }
    },
  };
}

export async function criarUsuarioComLogin(dados: DadosNovoUsuario): Promise<void> {
  const [app, auth, firestore, firebase] = await Promise.all([
    import('firebase/app'),
    import('firebase/auth'),
    import('firebase/firestore'),
    import('./firebase'),
  ]);
  const appSecundario = app.initializeApp(
    firebase.obterConfigFirebase(),
    `criar-usuario-${Date.now()}-${Math.random().toString(36).slice(2)}`,
  );
  const authSecundario = auth.getAuth(appSecundario);
  if (firebase.firebaseUsaEmuladores()) {
    auth.connectAuthEmulator(authSecundario, 'http://127.0.0.1:9099', { disableWarnings: true });
  }

  const authPrincipal = firebase.obterAuth();
  const db = firebase.obterDb();
  const service = createUserManagementService({
    async criarConta(email, senhaInicial) {
      const credential = await auth.createUserWithEmailAndPassword(authSecundario, email, senhaInicial);
      return {
        uid: credential.user.uid,
        remover: () => auth.deleteUser(credential.user),
      };
    },
    async salvarPerfil(uid, perfil) {
      await firestore.setDoc(firestore.doc(db, 'orgs', firebase.obterOrgId(), 'usuarios', uid), perfil);
    },
    async removerPerfil(uid) {
      await firestore.deleteDoc(firestore.doc(db, 'orgs', firebase.obterOrgId(), 'usuarios', uid));
    },
    async enviarRedefinicaoSenha(email) {
      await auth.sendPasswordResetEmail(authPrincipal, email);
    },
  });

  try {
    await service.criarUsuarioComLogin(dados);
  } finally {
    if (authSecundario.currentUser) await auth.signOut(authSecundario).catch(() => {});
    await app.deleteApp(appSecundario).catch(() => {});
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
