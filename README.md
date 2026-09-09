# Painel CEEAP

Cópia acadêmica (PI2) do Painel CEEAP — sistema de gestão de triagem e
encaminhamentos escolares para atendimentos especializados (Fonoaudiologia,
Psicologia, Multidisciplinar), com agendamento, frequência e geração de fichas.

Esta cópia contém **apenas o código**. Nenhuma credencial e nenhum dado real
acompanha o repositório — para rodar, use um projeto Firebase **próprio**.

## Stack

React + Vite + TypeScript + Tailwind CSS + Firebase (Firestore/Auth).

## Pré-requisitos

- Node.js 18+
- Um projeto no [Firebase](https://console.firebase.google.com) (Firestore + Authentication)

## Como rodar

```bash
npm install
```

Copie o template de variáveis e preencha com as credenciais do **seu** projeto Firebase:

```bash
cp .env.example .env
```

Preencha em `.env`:

```
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_STORAGE_BUCKET=
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_FIREBASE_APP_ID=
VITE_ORG_ID=
```

Suba o ambiente de desenvolvimento:

```bash
npm run dev
```

## Scripts úteis

```bash
npm run build     # build de produção
npm run preview   # serve o build localmente
npm test          # testes (Vitest)
```

## Regras do Firestore

O arquivo `firestore.rules` define o modelo de acesso (papéis `gestora` /
`profissional` e portal de envio). Faça o deploy com o Firebase CLI:

```bash
firebase deploy --only firestore:rules
```
