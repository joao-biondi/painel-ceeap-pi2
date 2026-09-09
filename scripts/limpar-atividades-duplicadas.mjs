import { readFileSync } from 'node:fs';
import { initializeApp } from 'firebase/app';
import { getAuth, signInWithEmailAndPassword } from 'firebase/auth';
import { collection, doc, getDocs, getFirestore, updateDoc } from 'firebase/firestore';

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
const somenteVer = process.argv.includes('--ver');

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

const snapshot = await getDocs(collection(db, 'orgs', org, 'atividades'));
const ativas = snapshot.docs
  .map((d) => ({ id: d.id, ...d.data() }))
  .filter((a) => !a.arquivadoEm);

const porNome = new Map();
for (const atividade of ativas) {
  const lista = porNome.get(atividade.nome) ?? [];
  lista.push(atividade);
  porNome.set(atividade.nome, lista);
}

let arquivadas = 0;

for (const [nome, lista] of porNome) {
  if (lista.length < 2) continue;
  lista.sort((a, b) => String(a.criadoEm ?? '').localeCompare(String(b.criadoEm ?? '')));
  const [manter, ...extras] = lista;
  console.log(`${nome}: mantendo ${manter.id}, arquivando ${extras.length}`);
  for (const extra of extras) {
    if (!somenteVer) {
      await updateDoc(doc(db, 'orgs', org, 'atividades', extra.id), {
        arquivadoEm: new Date().toISOString(),
      });
    }
    arquivadas += 1;
  }
}

console.log(`\n${arquivadas} cópia(s) ${somenteVer ? 'seriam arquivadas' : 'arquivadas'}. Restam ${ativas.length - arquivadas} atividades ativas.`);
process.exit(0);
