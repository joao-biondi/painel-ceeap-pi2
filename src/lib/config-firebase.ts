export const NOMES_VARIAVEIS_FIREBASE = [
  'VITE_FIREBASE_API_KEY',
  'VITE_FIREBASE_AUTH_DOMAIN',
  'VITE_FIREBASE_PROJECT_ID',
  'VITE_FIREBASE_STORAGE_BUCKET',
  'VITE_FIREBASE_MESSAGING_SENDER_ID',
  'VITE_FIREBASE_APP_ID',
  'VITE_ORG_ID',
] as const;

export const firestoreConfigurado = (): boolean =>
  NOMES_VARIAVEIS_FIREBASE.every((nome) => Boolean(import.meta.env[nome]));
