# Painel CEEAP (Centro de Educação Especial e Apoio Pedagógico)

O **Painel CEEAP** é uma plataforma web centralizada desenvolvida para otimizar e gerenciar o fluxo de atendimentos educacionais especializados na rede municipal de Santa Helena/PR. O sistema visa unificar a fila de triagem, automatizar o controle de frequência e integrar a comunicação entre escolas, recepção e profissionais especialistas (Fonoaudiólogos, Psicólogos e Equipe Multidisciplinar).

## Justificativa e Foco do Projeto

O projeto nasce da necessidade de superar os desafios atuais na gestão de apoio pedagógico especializado, caracterizados por silos de informação, falta de controle ativo de faltas e dificuldade no mapeamento de demandas. 

**Foco:** Criação de um Painel Web centralizado que automatize o controle de faltas, a fila de espera, a comunicação e a emissão de encaminhamentos pelas escolas através de um portal seguro.

---

## Tecnologias Utilizadas

A aplicação (SPA) foi desenvolvida utilizando tecnologias modernas focadas em performance e componentização:

*   **Front-end:** React 19, TypeScript, Vite, Tailwind CSS, Lucide-React (ícones).
*   **Back-end & Database:** Firebase Authentication (Gestão de Perfis) e Cloud Firestore (Banco de Dados NoSQL).
*   **Geração de Relatórios:** `jsPDF` e `jspdf-autotable` (PDF), `xlsx` (Excel).
*   **Testes:** Vitest.
*   **Hospedagem:** Vercel.

---

## Perfis de Acesso (RBAC)

O sistema possui controle de acesso rigoroso segmentado em 4 perfis:

1.  **Gestora (Administrador):** Acesso total. Gerencia usuários, visualiza logs de auditoria e possui permissão exclusiva para exclusão permanente de registros.
2.  **Recepcionista (Operacional):** Gerencia a fila de triagem, convoca alunos, agenda primeiras avaliações e lança a frequência diária.
3.  **Profissional Especialista (Clínico):** Acesso restrito aos pacientes vinculados para preenchimento de evolução e atividades da sessão.
4.  **Escolas / CMEIs (Usuário Externo):** Não possuem login. Acessam o sistema exclusivamente através de um **Portal Seguro (via link com token)** para submeter Fichas de Encaminhamento com o PDF assinado.

---

## Funcionalidades (Módulos Principais)

*   **Autenticação:** Login, perfis de usuário e redefinição de senha.
*   **Portal Externo:** Recebimento seguro de encaminhamentos das escolas (sem necessidade de conta).
*   **Sistema de Alertas:** Alertas visuais e sonoros na recepção para a entrada de novos encaminhamentos e alertas de 3 faltas.
*   **Fila de Triagem:** Gestão de status dos alunos (Espera, Em Atendimento, Pendente, Arquivado) por área de necessidade.
*   **Agendas e Vínculos:** Associação de pacientes a especialistas e disparo de links para o Google Calendar e WhatsApp.
*   **Frequência:** Lançamento diário e geração de ficha individual de frequência mensal.
*   **Dashboard & Relatórios:** Gráficos de demanda, exportação de relatórios customizados em PDF e Excel.

---

## Regras de Negócio e Segurança

1.  **Controle de Faltas:** O sistema emite alertas automáticos quando a criança atinge 3 faltas.
2.  **Segurança de Exclusão:** Proibição de *hard delete* para perfis não gestores (uso de Soft Delete / Arquivamento Temporário).
3.  **Auditoria Imutável:** Todas as alterações no Firestore gravam o autor, data, hora e o registro modificado.
4.  **Privacidade (LGPD):** Prontuários e evoluções clínicas são visíveis apenas pelo profissional responsável.

---

## Estrutura do Projeto

A estrutura segue o padrão arquitetural definido para React + Vite:

```text
painel-ceeap-pi2/
├── scripts/           # Scripts utilitários Node (backups, sanitização de BD, etc)
├── src/
│   ├── assets/        # Imagens e SVGs estáticos
│   ├── components/    # Componentes UI reutilizáveis, modais e telas do sistema
│   ├── hooks/         # Custom Hooks React (Autenticação, Sessão, Fetching do Firestore)
│   ├── lib/           # Regras de Negócio, Conexões Firebase, Relatórios e Testes Unitários
│   └── types/         # Interfaces e Tipagens TypeScript
├── firestore.rules    # Regras de segurança e validações do Banco de Dados
├── tailwind.config.js # Configurações de estilo e paleta de cores
└── vite.config.js     # Configuração do Bundler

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
