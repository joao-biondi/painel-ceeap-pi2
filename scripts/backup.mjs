import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { initializeApp } from 'firebase/app';
import { getAuth, signInWithEmailAndPassword } from 'firebase/auth';
import { collection, getDocs, getFirestore } from 'firebase/firestore';

const COLECOES = [
  'alunos',
  'instituicoes',
  'profissionais',
  'usuarios',
  'atividades',
  'frequencia',
  'historico',
  'tokens',
];

const lerEnv = () => {
  const bruto = readFileSync(new URL('../.env', import.meta.url), 'utf8');
  const mapa = {};
  for (const linha of bruto.split('\n')) {
    const corte = linha.indexOf('=');
    if (corte > 0 && !linha.trim().startsWith('#')) {
      mapa[linha.slice(0, corte).trim()] = linha.slice(corte + 1).trim();
    }
  }
  return mapa;
};

const env = lerEnv();
const email = process.env.CEEAP_EMAIL;
const senha = process.env.CEEAP_SENHA;

if (!email || !senha) {
  console.error('Defina CEEAP_EMAIL e CEEAP_SENHA antes de rodar.');
  process.exit(1);
}

const app = initializeApp({
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: env.VITE_FIREBASE_APP_ID,
});

const org = env.VITE_ORG_ID;
const db = getFirestore(app);

await signInWithEmailAndPassword(getAuth(app), email, senha);

const hoje = new Date();
const carimbo = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}-${String(hoje.getDate()).padStart(2, '0')}`;
const pasta = new URL(`../backups/${carimbo}/`, import.meta.url);
mkdirSync(pasta, { recursive: true });

let totalDocumentos = 0;

for (const nomeColecao of COLECOES) {
  const snapshot = await getDocs(collection(db, 'orgs', org, nomeColecao));
  const documentos = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
  writeFileSync(new URL(`${nomeColecao}.json`, pasta), JSON.stringify(documentos, null, 2));
  console.log(`${nomeColecao}: ${documentos.length}`);
  totalDocumentos += documentos.length;
}

console.log(`\nBackup de ${totalDocumentos} registro(s) salvo em backups/${carimbo}/`);
process.exit(0);
