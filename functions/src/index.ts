import { getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { logger } from 'firebase-functions';
import { HttpsError, onCall, type CallableRequest } from 'firebase-functions/v2/https';
import {
  createPortalService,
  mapPortalServiceError,
  PORTAL_INTERNAL_ERROR_MESSAGE,
  type PortalCaller,
} from './portal-service';
import { callableRuntimeOptions, portalRateLimitsFromEnvironment } from './runtime-options';

const orgId = process.env.ORG_ID?.trim();
if (!orgId) throw new Error('ORG_ID precisa estar configurado para as Cloud Functions.');

const app = getApps()[0] ?? initializeApp();
const db = getFirestore(app);
const service = createPortalService({ db, orgId, rateLimits: portalRateLimitsFromEnvironment() });
const options = callableRuntimeOptions(process.env.FUNCTIONS_EMULATOR === 'true');

function portalCaller(request: CallableRequest<unknown>): PortalCaller {
  const firebaseToken = (request.auth?.token as { firebase?: { sign_in_provider?: string } } | undefined)
    ?.firebase;
  return {
    uid: request.auth?.uid ?? '',
    signInProvider: firebaseToken?.sign_in_provider ?? '',
  };
}

function asHttpsError(error: unknown): HttpsError {
  if (error instanceof HttpsError && error.code !== 'internal') return error;
  const errorShape = error as { code?: unknown };
  const mapped = mapPortalServiceError(error);
  if (mapped.code === 'internal') {
    logger.error('Falha interna em callable do portal.', {
      errorName: error instanceof Error ? error.name : typeof error,
      errorCode: typeof errorShape?.code === 'string' ? errorShape.code : 'unknown',
    });
    return new HttpsError('internal', PORTAL_INTERNAL_ERROR_MESSAGE);
  }
  return new HttpsError(mapped.code, mapped.message);
}

export const submitPortalReferral = onCall(options, async (request) => {
  try {
    return await service.submitPortalReferral(portalCaller(request), request.data);
  } catch (error) {
    throw asHttpsError(error);
  }
});

export const attachSignedReferral = onCall(options, async (request) => {
  try {
    await service.attachSignedReferral(portalCaller(request), request.data);
    return { ok: true };
  } catch (error) {
    throw asHttpsError(error);
  }
});

export const deleteStudentRecord = onCall(options, async (request) => {
  try {
    const data = request.data as { alunoId?: unknown };
    if (typeof data?.alunoId !== 'string') {
      throw new HttpsError('invalid-argument', 'alunoId é obrigatório.');
    }
    await service.deleteStudentRecord(portalCaller(request), data.alunoId);
    return { ok: true };
  } catch (error) {
    throw asHttpsError(error);
  }
});
