import { readFileSync } from 'node:fs';
import { initializeApp } from 'firebase/app';
import { getAuth, signInWithEmailAndPassword } from 'firebase/auth';
import { collection, doc, getDocs, getFirestore, updateDoc } from 'firebase/firestore';

const LIGACOES = new Set(['da', 'de', 'di', 'do', 'du', 'das', 'dos', 'e']);
const SIGLAS = new Set(['CMEI', 'CEEAP', 'EMEF', 'EMEI', 'APAE', 'WISC', 'PR']);

const normalizarNome = (nome) =>
  nome
    .trim()
    .replace(/\s+/g, ' ')
    .split(' ')
    .map((palavra, indice) => {
      if (SIGLAS.has(palavra.toLocaleUpperCase('pt-BR'))) return palavra.toLocaleUpperCase('pt-BR');
      const minuscula = palavra.toLocaleLowerCase('pt-BR');
      if (indice > 0 && LIGACOES.has(minuscula)) return minuscula;
      return minuscula.replace(/(^|['’\-])(\p{Ll})/gu, (_, separador, letra) =>
        separador + letra.toLocaleUpperCase('pt-BR'),
      );
    })
    .join(' ');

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
  console.error('Defina CEEAP_EMAIL e CEEAP_SENHA nas variáveis de ambiente antes de rodar.');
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
console.log(`Conectado em ${env.VITE_FIREBASE_PROJECT_ID} / ${org}${somenteVer ? ' (apenas conferindo)' : ''}\n`);

let mudancas = 0;

for (const nomeColecao of ['alunos', 'instituicoes', 'profissionais', 'usuarios']) {
  const snapshot = await getDocs(collection(db, 'orgs', org, nomeColecao));
  for (const documento of snapshot.docs) {
    const atual = documento.data().nome;
    if (typeof atual !== 'string' || !atual.trim()) continue;
    const novo = normalizarNome(atual);
    if (novo === atual) continue;
    console.log(`${nomeColecao}: ${atual}  ->  ${novo}`);
    mudancas += 1;
    if (!somenteVer) await updateDoc(doc(db, 'orgs', org, nomeColecao, documento.id), { nome: novo });
  }
}

const tokens = await getDocs(collection(db, 'orgs', org, 'tokens'));
for (const documento of tokens.docs) {
  const professores = documento.data().professores;
  if (!Array.isArray(professores) || professores.length === 0) continue;
  const novos = professores.map((p) => (typeof p === 'string' ? normalizarNome(p) : p));
  if (novos.join('|') === professores.join('|')) continue;
  console.log(`professores: ${professores.join(', ')}  ->  ${novos.join(', ')}`);
  mudancas += 1;
  if (!somenteVer) await updateDoc(doc(db, 'orgs', org, 'tokens', documento.id), { professores: novos });
}

console.log(`\n${mudancas} nome(s) ${somenteVer ? 'seriam ajustados' : 'ajustados'}.`);
process.exit(0);
