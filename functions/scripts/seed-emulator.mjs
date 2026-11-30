import { deleteApp, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const DEMO_PROJECT_ID = 'demo-ceeap-pi2';

function normalizarHost(host, portaEsperada, nome) {
  if (typeof host !== 'string' || !host.trim()) throw new Error(`${nome} precisa apontar para localhost.`);
  let url;
  try {
    url = new URL(host.includes('://') ? host : `http://${host}`);
  } catch {
    throw new Error(`${nome} precisa apontar para localhost.`);
  }
  if (!['127.0.0.1', 'localhost', '::1'].includes(url.hostname) || Number(url.port) !== portaEsperada) {
    throw new Error(`${nome} precisa usar localhost:${portaEsperada}.`);
  }
  return `${url.hostname}:${url.port}`;
}

export function assertSafeSeedTarget({ projectId, firestoreHost, authHost }) {
  if (projectId !== DEMO_PROJECT_ID) {
    throw new Error(`O seed só pode alterar o projeto ${DEMO_PROJECT_ID}.`);
  }
  normalizarHost(firestoreHost, 8080, 'Firestore Emulator');
  normalizarHost(authHost, 9099, 'Auth Emulator');
}

async function limparFirestore(firestoreHost, projectId) {
  const response = await fetch(
    `http://${firestoreHost}/emulator/v1/projects/${projectId}/databases/(default)/documents`,
    { method: 'DELETE' },
  );
  if (!response.ok) throw new Error(`Não foi possível limpar o Firestore Emulator (${response.status}).`);
}

async function limparUsuarios(auth) {
  let pageToken;
  do {
    const page = await auth.listUsers(1000, pageToken);
    if (page.users.length > 0) {
      const result = await auth.deleteUsers(page.users.map((user) => user.uid));
      if (result.failureCount > 0) throw new Error('Não foi possível remover todas as contas demo anteriores.');
    }
    pageToken = page.pageToken;
  } while (pageToken);
}

export async function seedEmulator({
  projectId = DEMO_PROJECT_ID,
  firestoreHost = '127.0.0.1:8080',
  authHost = '127.0.0.1:9099',
  fixture,
}) {
  assertSafeSeedTarget({ projectId, firestoreHost, authHost });
  if (!fixture || typeof fixture.organizationId !== 'string' || !Array.isArray(fixture.users) || !Array.isArray(fixture.documents)) {
    throw new Error('Fixture demo inválido.');
  }

  process.env.FIRESTORE_EMULATOR_HOST = firestoreHost;
  process.env.FIREBASE_AUTH_EMULATOR_HOST = authHost;
  const app = initializeApp({ projectId }, `seed-${Date.now()}`);
  try {
    const auth = getAuth(app);
    const db = getFirestore(app);
    await limparFirestore(firestoreHost, projectId);
    await limparUsuarios(auth);

    for (const user of fixture.users) {
      await auth.createUser({
        uid: user.uid,
        email: user.email,
        password: user.password,
        displayName: user.displayName,
      });
      await db.doc(`orgs/${fixture.organizationId}/usuarios/${user.uid}`).set(user.profile);
    }

    for (const document of fixture.documents) {
      if (typeof document.path !== 'string' || !document.path || !document.data) {
        throw new Error('Fixture contém um documento inválido.');
      }
      await db.doc(`orgs/${fixture.organizationId}/${document.path}`).set(document.data);
    }

    return { users: fixture.users.length, documents: fixture.documents.length };
  } finally {
    await deleteApp(app);
  }
}

async function carregarFixture() {
  const fixtureUrl = new URL('../../emulator/seed-data.json', import.meta.url);
  return JSON.parse(await readFile(fixtureUrl, 'utf8'));
}

const executedDirectly = process.argv[1]
  && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (executedDirectly) {
  const projectId = process.env.GCLOUD_PROJECT ?? process.env.GOOGLE_CLOUD_PROJECT ?? DEMO_PROJECT_ID;
  const firestoreHost = process.env.FIRESTORE_EMULATOR_HOST ?? '127.0.0.1:8080';
  const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST ?? '127.0.0.1:9099';
  try {
    const fixture = await carregarFixture();
    const result = await seedEmulator({ projectId, firestoreHost, authHost, fixture });
    console.log(`Fixture sintético carregado no ${DEMO_PROJECT_ID}: ${result.users} contas e ${result.documents} documentos.`);
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}
