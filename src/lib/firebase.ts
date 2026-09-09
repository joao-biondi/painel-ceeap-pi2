import { initializeApp, type FirebaseApp } from 'firebase/app';
import { getFirestore, type Firestore } from 'firebase/firestore';
import { NOMES_VARIAVEIS_FIREBASE } from './config-firebase';

let appCache: FirebaseApp | null = null;

export const obterConfigFirebase = () => {
  const faltando = NOMES_VARIAVEIS_FIREBASE.filter((nome) => !import.meta.env[nome]);
  if (faltando.length > 0) {
    throw new Error(
      `Variáveis de ambiente ausentes: ${faltando.join(', ')}. Copie .env.example para .env e preencha.`,
    );
  }
  return {
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appId: import.meta.env.VITE_FIREBASE_APP_ID,
  };
};

const obterApp = (): FirebaseApp => {
  if (!appCache) {
    appCache = initializeApp(obterConfigFirebase());
  }
  return appCache;
};

export const obterDb = (): Firestore => getFirestore(obterApp());

export const obterOrgId = (): string => import.meta.env.VITE_ORG_ID;
