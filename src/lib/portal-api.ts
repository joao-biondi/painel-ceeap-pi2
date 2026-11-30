import { httpsCallable } from 'firebase/functions';
import type { FichaAssinada } from '../types/dominio';
import type { EnvioPortal } from '../types/portal';
import { obterAuth, obterFunctions } from './firebase';

const TOKEN_PORTAL_VALIDO = /^[0-9a-f]{32}$/;
const ALUNO_ID_VALIDO = /^[A-Za-z0-9_-]{10,40}$/;

export type PortalCallableName = 'submitPortalReferral' | 'attachSignedReferral';

export interface PortalApiDependencies {
  isAnonymousSession: () => boolean;
  call: (name: PortalCallableName, payload: unknown) => Promise<unknown>;
}

function exigirToken(token: string): void {
  if (!TOKEN_PORTAL_VALIDO.test(token)) {
    throw new Error('O token do link do portal está ausente ou inválido. Abra novamente o link enviado pela escola.');
  }
}

function exigirSessaoAnonima(isAnonymousSession: () => boolean): void {
  if (!isAnonymousSession()) {
    throw new Error('O portal precisa de uma sessão anônima válida. Recarregue a página pelo link da escola.');
  }
}

function validarRespostaAluno(response: unknown): { alunoId: string } {
  if (
    typeof response !== 'object'
    || response === null
    || !('alunoId' in response)
    || typeof response.alunoId !== 'string'
    || !ALUNO_ID_VALIDO.test(response.alunoId)
  ) {
    throw new Error('O servidor retornou uma resposta inválida para o encaminhamento.');
  }
  return { alunoId: response.alunoId };
}

export function createPortalApi({ isAnonymousSession, call }: PortalApiDependencies) {
  return {
    async enviarEncaminhamento(token: string, referral: EnvioPortal): Promise<{ alunoId: string }> {
      exigirToken(token);
      exigirSessaoAnonima(isAnonymousSession);
      return validarRespostaAluno(await call('submitPortalReferral', { token, referral }));
    },

    async anexarFichaAssinada(
      token: string,
      alunoId: string,
      arquivo: FichaAssinada,
    ): Promise<void> {
      exigirToken(token);
      exigirSessaoAnonima(isAnonymousSession);
      if (!ALUNO_ID_VALIDO.test(alunoId)) throw new Error('Identificador do encaminhamento inválido.');
      await call('attachSignedReferral', {
        token,
        alunoId,
        fichaAssinada: {
          nomeArquivo: arquivo.nomeArquivo,
          dataUrl: arquivo.dataUrl,
        },
      });
    },
  };
}

const apiFirebase = createPortalApi({
  isAnonymousSession: () => obterAuth().currentUser?.isAnonymous === true,
  call: async (name, payload) => {
    const callable = httpsCallable(obterFunctions(), name);
    const result = await callable(payload);
    return result.data;
  },
});

export const enviarEncaminhamento = apiFirebase.enviarEncaminhamento;
export const anexarFichaAssinada = apiFirebase.anexarFichaAssinada;
