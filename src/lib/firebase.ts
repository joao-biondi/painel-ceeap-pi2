import { initializeApp, type FirebaseApp } from 'firebase/app';
import {
  initializeAppCheck,
  ReCaptchaEnterpriseProvider,
} from 'firebase/app-check';
import { connectAuthEmulator, getAuth, type Auth } from 'firebase/auth';
import {
  connectFirestoreEmulator,
  getFirestore,
  type Firestore,
} from 'firebase/firestore';
import {
  connectFunctionsEmulator,
  getFunctions,
  type Functions,
} from 'firebase/functions';
import { NOMES_VARIAVEIS_FIREBASE } from './config-firebase';

const PORTAL_EMULATOR_PROJECT = 'demo-ceeap-pi2';
const usandoEmuladores = import.meta.env.VITE_USE_FIREBASE_EMULATORS === 'true';

let appCache: FirebaseApp | null = null;
let authCache: Auth | null = null;
let dbCache: Firestore | null = null;
let functionsCache: Functions | null = null;
let appCheckInicializado = false;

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

export const obterApp = (): FirebaseApp => {
  if (appCache) return appCache;

  const config = obterConfigFirebase();
  if (usandoEmuladores && config.projectId !== PORTAL_EMULATOR_PROJECT) {
    throw new Error(`O Emulator só pode usar o projeto ${PORTAL_EMULATOR_PROJECT}.`);
  }
  const siteKey = import.meta.env.VITE_FIREBASE_APPCHECK_SITE_KEY?.trim();
  if (!usandoEmuladores && !siteKey) {
    throw new Error('Configure VITE_FIREBASE_APPCHECK_SITE_KEY para ativar o App Check.');
  }

  appCache = initializeApp(config);
  if (!usandoEmuladores) {
    initializeAppCheck(appCache, {
      provider: new ReCaptchaEnterpriseProvider(siteKey),
      isTokenAutoRefreshEnabled: true,
    });
    appCheckInicializado = true;
  }
  return appCache;
};

export const obterAuth = (): Auth => {
  if (authCache) return authCache;
  authCache = getAuth(obterApp());
  if (usandoEmuladores) connectAuthEmulator(authCache, 'http://127.0.0.1:9099', { disableWarnings: true });
  return authCache;
};

export const obterDb = (): Firestore => {
  if (dbCache) return dbCache;
  dbCache = getFirestore(obterApp());
  if (usandoEmuladores) connectFirestoreEmulator(dbCache, '127.0.0.1', 8080);
  return dbCache;
};

export const obterFunctions = (): Functions => {
  if (functionsCache) return functionsCache;
  const region = import.meta.env.VITE_FIREBASE_FUNCTIONS_REGION?.trim() || 'us-central1';
  functionsCache = getFunctions(obterApp(), region);
  if (usandoEmuladores) connectFunctionsEmulator(functionsCache, '127.0.0.1', 5001);
  return functionsCache;
};

export const obterOrgId = (): string => import.meta.env.VITE_ORG_ID;

export const firebaseUsaEmuladores = (): boolean => usandoEmuladores;
export const firebaseAppCheckConfigurado = (): boolean => appCheckInicializado;
