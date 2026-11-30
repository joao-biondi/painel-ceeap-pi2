import type { Firestore, Transaction } from 'firebase-admin/firestore';

export const PORTAL_RATE_LIMIT_DEFAULTS = { perHour: 20, perDay: 100 } as const;
export interface PortalRateLimits {
  perHour: number;
  perDay: number;
}
export type PortalRateLimitAction = 'submission' | 'attachment';

export class PortalRateLimitError extends Error {
  readonly code = 'resource-exhausted';

  constructor(message = 'Limite de envios do portal atingido.') {
    super(message);
    this.name = 'PortalRateLimitError';
  }
}

export interface PortalRateLimiterOptions {
  db: Firestore;
  orgId: string;
  now?: () => Date;
  limits?: PortalRateLimits;
}

export function createPortalRateLimiter({ db, orgId, now = () => new Date(), limits = PORTAL_RATE_LIMIT_DEFAULTS }: PortalRateLimiterOptions) {
  const refForTokenHash = (tokenHash: string, action: PortalRateLimitAction) =>
    db.doc(`orgs/${orgId}/portalRateLimits/${tokenHash}_${action}`);

  const reserveInTransaction = async (
    transaction: Transaction,
    tokenHash: string,
    action: PortalRateLimitAction = 'submission',
  ): Promise<void> => {
    if (!/^[0-9a-f]{64}$/.test(tokenHash)) throw new Error('Hash de token inválido.');

    const ref = refForTokenHash(tokenHash, action);
    const snapshot = await transaction.get(ref);
    const dados = snapshot.data() ?? {};
    const atual = now();
    const horaUtc = atual.toISOString().slice(0, 13);
    const diaUtc = atual.toISOString().slice(0, 10);
    const enviosNaHora = dados.horaUtc === horaUtc ? Number(dados.enviosNaHora ?? 0) : 0;
    const enviosNoDia = dados.diaUtc === diaUtc ? Number(dados.enviosNoDia ?? 0) : 0;

    if (enviosNaHora >= limits.perHour || enviosNoDia >= limits.perDay) {
      throw new PortalRateLimitError();
    }

    transaction.set(ref, {
      horaUtc,
      enviosNaHora: enviosNaHora + 1,
      diaUtc,
      enviosNoDia: enviosNoDia + 1,
      atualizadoEm: atual.toISOString(),
    });
  };

  return {
    consume(tokenHash: string, action: PortalRateLimitAction = 'submission'): Promise<void> {
      return db.runTransaction((transaction) => reserveInTransaction(transaction, tokenHash, action));
    },
    reserveInTransaction,
  };
}
