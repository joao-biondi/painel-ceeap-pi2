import { deleteApp, initializeApp } from 'firebase-admin/app';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createPortalRateLimiter, PORTAL_RATE_LIMIT_DEFAULTS } from './rate-limit';

const PROJECT_ID = 'demo-ceeap-pi2';
const ORG_ID = 'ceeap-santa-helena';
const TOKEN_HASH = 'a'.repeat(64);
let firestore: Firestore;
let app: ReturnType<typeof initializeApp>;

async function limparFirestoreEmulado(): Promise<void> {
  if (!process.env.FIRESTORE_EMULATOR_HOST) {
    throw new Error('Este teste só pode usar o Firestore Emulator.');
  }
  const response = await fetch(
    `http://127.0.0.1:8080/emulator/v1/projects/${PROJECT_ID}/databases/(default)/documents`,
    { method: 'DELETE' },
  );
  if (!response.ok) throw new Error(`Falha ao limpar o Firestore Emulator: ${response.status}`);
}

beforeAll(() => {
  process.env.FIRESTORE_EMULATOR_HOST ??= '127.0.0.1:8080';
  process.env.GCLOUD_PROJECT ??= PROJECT_ID;
  app = initializeApp({ projectId: PROJECT_ID }, `portal-rate-limit-tests-${Date.now()}`);
  firestore = getFirestore(app);
});

beforeEach(limparFirestoreEmulado);

afterAll(async () => {
  await deleteApp(app);
});

describe('portal submission quotas', () => {
  it('uses the approved production limits', () => {
    expect(PORTAL_RATE_LIMIT_DEFAULTS).toEqual({ perHour: 20, perDay: 100 });
  });

  it('enforces hourly and daily limits across UTC hour windows', async () => {
    let now = new Date('2026-11-28T10:00:00.000Z');
    const limiter = createPortalRateLimiter({
      db: firestore,
      orgId: ORG_ID,
      now: () => new Date(now),
      limits: { perHour: 2, perDay: 3 },
    });

    await limiter.consume(TOKEN_HASH);
    await limiter.consume(TOKEN_HASH);
    await expect(limiter.consume(TOKEN_HASH)).rejects.toMatchObject({ code: 'resource-exhausted' });

    now = new Date('2026-11-28T11:00:00.000Z');
    await limiter.consume(TOKEN_HASH);
    await expect(limiter.consume(TOKEN_HASH)).rejects.toMatchObject({ code: 'resource-exhausted' });
  });

  it('keeps concurrent submissions within the hourly quota', async () => {
    const limiter = createPortalRateLimiter({
      db: firestore,
      orgId: ORG_ID,
      now: () => new Date('2026-11-28T12:00:00.000Z'),
      limits: { perHour: 2, perDay: 10 },
    });
    const results = await Promise.allSettled(
      Array.from({ length: 5 }, () => limiter.consume(TOKEN_HASH)),
    );

    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(2);
    expect(results.filter((result) => result.status === 'rejected')).toHaveLength(3);
  }, 30_000);

  it('keeps attachment attempts in their own per-token quota window', async () => {
    const limiter = createPortalRateLimiter({
      db: firestore,
      orgId: ORG_ID,
      now: () => new Date('2026-11-28T13:00:00.000Z'),
      limits: { perHour: 1, perDay: 1 },
    });

    await limiter.consume(TOKEN_HASH, 'submission');
    await limiter.consume(TOKEN_HASH, 'attachment');
    await expect(limiter.consume(TOKEN_HASH, 'attachment'))
      .rejects.toMatchObject({ code: 'resource-exhausted' });
    await expect(limiter.consume(TOKEN_HASH, 'submission'))
      .rejects.toMatchObject({ code: 'resource-exhausted' });
  });
});
