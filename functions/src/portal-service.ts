import { createHash } from 'node:crypto';
import type { Firestore } from 'firebase-admin/firestore';
import { PortalPayloadError, parsePortalReferral, parseSignedPdf, type PortalReferralInput, type SignedPdfInput } from './portal-schema';
import { createPortalRateLimiter, PortalRateLimitError, type PortalRateLimits } from './rate-limit';

export interface PortalCaller {
  uid: string;
  signInProvider: string;
}

export type PortalServiceErrorCode =
  | 'unauthenticated'
  | 'permission-denied'
  | 'not-found'
  | 'invalid-argument'
  | 'resource-exhausted'
  | 'failed-precondition'
  | 'internal';

export class PortalServiceError extends Error {
  constructor(readonly code: PortalServiceErrorCode, message: string) {
    super(message);
    this.name = 'PortalServiceError';
  }
}

export interface PortalServiceDependencies {
  db: Firestore;
  orgId: string;
  now?: () => Date;
  rateLimits?: PortalRateLimits;
}

export const PORTAL_INTERNAL_ERROR_MESSAGE = 'Não foi possível processar a solicitação. Tente novamente mais tarde.';

interface SubmitPortalReferralInput {
  token: string;
  referral: PortalReferralInput;
}

interface AttachSignedReferralInput {
  token: string;
  alunoId: string;
  fichaAssinada: SignedPdfInput;
}

function comoRegistro(value: unknown, field: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new PortalServiceError('invalid-argument', `${field} deve ser um objeto.`);
  }
  return value as Record<string, unknown>;
}

function chavesPermitidas(
  value: Record<string, unknown>,
  allowed: readonly string[],
  field: string,
): void {
  if (Object.keys(value).some((key) => !allowed.includes(key))) {
    throw new PortalServiceError('invalid-argument', `${field} contém campos não permitidos.`);
  }
}

function lerPortalToken(value: unknown): string {
  if (typeof value !== 'string' || !/^[0-9a-f]{32}$/.test(value)) {
    throw new PortalServiceError('permission-denied', 'Link do portal inválido ou expirado.');
  }
  return value;
}

function exigirSessaoAnonima(caller: PortalCaller): void {
  if (!caller.uid || caller.signInProvider !== 'anonymous') {
    throw new PortalServiceError('unauthenticated', 'O portal requer uma sessão anônima válida.');
  }
}

function hashPortalToken(token: string): string {
  return createHash('sha256').update(token, 'utf8').digest('hex');
}

function mensagemErro(error: unknown): string {
  return error instanceof Error ? error.message : 'Não foi possível processar o encaminhamento.';
}

export function createPortalService({ db, orgId, now = () => new Date(), rateLimits }: PortalServiceDependencies) {
  const rateLimiter = createPortalRateLimiter({ db, orgId, now, limits: rateLimits });
  const document = (collection: string, id: string) => db.doc(`orgs/${orgId}/${collection}/${id}`);

  async function submitPortalReferral(
    caller: PortalCaller,
    input: unknown,
  ): Promise<{ alunoId: string }> {
    exigirSessaoAnonima(caller);
    const request = comoRegistro(input, 'encaminhamento');
    chavesPermitidas(request, ['token', 'referral'], 'encaminhamento');
    const token = lerPortalToken(request.token);
    let referral: PortalReferralInput;
    try {
      referral = parsePortalReferral(request.referral);
    } catch (error) {
      throw new PortalServiceError('invalid-argument', mensagemErro(error));
    }

    const tokenHash = hashPortalToken(token);
    const tokenRef = document('tokens', token);
    const institutionRef = document('instituicoes', referral.instituicaoId);
    const studentRef = db.collection('orgs').doc(orgId).collection('alunos').doc();
    const fichaRef = document('fichas', studentRef.id);
    const createdAt = now().toISOString();

    await db.runTransaction(async (transaction) => {
      const [tokenSnapshot, institutionSnapshot] = await Promise.all([
        transaction.get(tokenRef),
        transaction.get(institutionRef),
      ]);
      if (!tokenSnapshot.exists) {
        throw new PortalServiceError('permission-denied', 'Link do portal inválido ou expirado.');
      }

      const tokenData = tokenSnapshot.data();
      if (
        tokenData?.instituicaoId !== referral.instituicaoId ||
        !institutionSnapshot.exists ||
        institutionSnapshot.data()?.arquivadoEm != null
      ) {
        throw new PortalServiceError('permission-denied', 'O token não autoriza esta instituição.');
      }

      try {
        await rateLimiter.reserveInTransaction(transaction, tokenHash, 'submission');
      } catch (error) {
        if (error instanceof PortalRateLimitError) {
          throw new PortalServiceError(error.code, error.message);
        }
        throw error;
      }

      transaction.create(studentRef, {
        criadoEm: createdAt,
        arquivadoEm: null,
        nome: referral.nome,
        instituicaoId: referral.instituicaoId,
        necessidadeFono: referral.necessidadeFono,
        necessidadePsi: referral.necessidadePsi,
        necessidadeMulti: referral.necessidadeMulti,
        statusFono: referral.necessidadeFono ? 'ESPERA' : null,
        statusPsi: referral.necessidadePsi ? 'ESPERA' : null,
        statusMulti: referral.necessidadeMulti ? 'ESPERA' : null,
        profissionalIds: [],
        isNew: true,
        diasFono: [],
        diasPsi: [],
        diasMulti: [],
      });
      transaction.create(fichaRef, {
        criadoEm: createdAt,
        ficha: referral.ficha,
        observacoes: referral.observacoes,
        enviadoPor: referral.enviadoPor,
        prioridade: referral.prioridade || null,
        motivoPrioridade: referral.motivoPrioridade || null,
        motivoArquivamento: null,
        fichaAssinada: null,
        telefone: referral.ficha.telefone || null,
        portalTokenHash: tokenHash,
      });
    });

    return { alunoId: studentRef.id };
  }

  async function attachSignedReferral(caller: PortalCaller, input: unknown): Promise<void> {
    exigirSessaoAnonima(caller);
    const request = comoRegistro(input, 'anexo');
    chavesPermitidas(request, ['token', 'alunoId', 'fichaAssinada'], 'anexo');
    const token = lerPortalToken(request.token);
    if (typeof request.alunoId !== 'string' || !/^[A-Za-z0-9_-]{10,40}$/.test(request.alunoId)) {
      throw new PortalServiceError('permission-denied', 'Encaminhamento inválido.');
    }

    const tokenHash = hashPortalToken(token);
    const tokenRef = document('tokens', token);
    const studentRef = document('alunos', request.alunoId);
    const fichaRef = document('fichas', request.alunoId);

    const result = await db.runTransaction(async (transaction) => {
      const [tokenSnapshot, studentSnapshot, fichaSnapshot] = await Promise.all([
        transaction.get(tokenRef),
        transaction.get(studentRef),
        transaction.get(fichaRef),
      ]);
      if (!tokenSnapshot.exists || !studentSnapshot.exists || !fichaSnapshot.exists) {
        throw new PortalServiceError('permission-denied', 'O token não autoriza este encaminhamento.');
      }

      const tokenData = tokenSnapshot.data();
      const studentData = studentSnapshot.data();
      const fichaData = fichaSnapshot.data();
      if (
        tokenData?.instituicaoId !== studentData?.instituicaoId ||
        fichaData?.portalTokenHash !== tokenHash
      ) {
        throw new PortalServiceError('permission-denied', 'O token não autoriza este encaminhamento.');
      }
      if (studentData?.isNew !== true) {
        throw new PortalServiceError('failed-precondition', 'O encaminhamento já foi aceito.');
      }
      if (fichaData?.fichaAssinada != null) {
        throw new PortalServiceError('failed-precondition', 'A ficha assinada já foi anexada.');
      }

      try {
        await rateLimiter.reserveInTransaction(transaction, tokenHash, 'attachment');
      } catch (error) {
        if (error instanceof PortalRateLimitError) {
          return { error: new PortalServiceError(error.code, error.message) };
        }
        throw error;
      }

      let fichaAssinada: SignedPdfInput;
      try {
        fichaAssinada = parseSignedPdf(request.fichaAssinada);
      } catch (error) {
        return { error: new PortalServiceError('invalid-argument', mensagemErro(error)) };
      }

      transaction.update(fichaRef, {
        fichaAssinada: { ...fichaAssinada, anexadaEm: now().toISOString() },
      });
      return { error: null };
    });
    if (result.error) throw result.error;
  }

  async function deleteStudentRecord(caller: PortalCaller, alunoId: string): Promise<void> {
    if (!caller.uid || caller.signInProvider === 'anonymous') {
      throw new PortalServiceError('unauthenticated', 'Autenticação de equipe obrigatória.');
    }
    if (typeof alunoId !== 'string' || !/^[A-Za-z0-9_-]{10,40}$/.test(alunoId)) {
      throw new PortalServiceError('invalid-argument', 'Identificador do aluno inválido.');
    }

    const profile = await document('usuarios', caller.uid).get();
    if (!profile.exists || profile.data()?.papel !== 'gestora') {
      throw new PortalServiceError('permission-denied', 'Somente a gestora pode excluir alunos.');
    }

    const studentRef = document('alunos', alunoId);
    if (!(await studentRef.get()).exists) throw new PortalServiceError('not-found', 'Aluno não encontrado.');

    await Promise.all([db.recursiveDelete(studentRef), document('fichas', alunoId).delete()]);
  }

  return { submitPortalReferral, attachSignedReferral, deleteStudentRecord };
}

export function mapPortalServiceError(error: unknown): PortalServiceError {
  if (error instanceof PortalServiceError) {
    return error.code === 'internal'
      ? new PortalServiceError('internal', PORTAL_INTERNAL_ERROR_MESSAGE)
      : error;
  }
  if (error instanceof PortalRateLimitError) {
    return new PortalServiceError('resource-exhausted', error.message);
  }
  if (error instanceof PortalPayloadError) {
    return new PortalServiceError('invalid-argument', error.message);
  }
  return new PortalServiceError('internal', PORTAL_INTERNAL_ERROR_MESSAGE);
}
