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
2.  **Recepcionista (Operacional):** Lê dados operacionais e frequência, lança presença e não acessa fichas, PDFs assinados ou histórico clínico.
3.  **Profissional Especialista (Clínico):** Lê somente os alunos vinculados; altera a própria agenda, status da especialidade e observações clínicas.
4.  **Escolas / CMEIs (Usuário Externo):** Não criam senha. Abrem o **Portal Seguro (via link com token)** para enviar encaminhamentos e anexar o PDF assinado.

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
2.  **Segurança de Exclusão:** Somente a gestora pode excluir permanentemente um aluno; a Function remove os dados aninhados junto da ficha.
3.  **Auditoria:** Alterações relevantes em alunos geram entradas de histórico com autor, data e resumo; essas entradas não podem ser alteradas ou removidas pelos clientes.
4.  **Privacidade (LGPD):** Dados operacionais ficam separados das fichas privadas. A gestora possui acesso organizacional; profissionais veem fichas e histórico somente de alunos vinculados; a recepção não vê fichas, PDFs ou histórico.
5.  **Frequência e histórico:** Os registros ficam em subcoleções de cada aluno. O cliente consulta essas subcoleções por caminho de aluno; não há leitura global por collection-group.
6.  **Portal e acessos:** Encaminhamentos e anexos passam por Cloud Functions com App Check e token de escola. Cada tipo de operação tem limite separado de 20 por hora e 100 por dia por token. Novos usuários recebem e-mail para definir a própria senha.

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

- Node.js 22+
- Java 21+ para o Firestore Emulator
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

## Testar localmente com Firebase Emulator

O fixture do repositório contém apenas contas e dados fictícios. O seed limpa e recria os dados do projeto local `demo-ceeap-pi2`; o script recusa outros projetos e endpoints fora de localhost.

Instale também as dependências das Cloud Functions e prepare o arquivo Vite do Emulator:

```bash
npm --prefix functions install
```

No PowerShell, copie o arquivo de exemplo:

```powershell
Copy-Item .env.emulator.example .env.emulator
```

Inicie Auth, Firestore e Functions Emulators em um terminal:

```bash
npm run emulators:start
```

Em outro terminal, carregue o fixture sintético e rode a aplicação usando `mode=emulator`:

```bash
npm run emulators:seed
npm run dev -- --mode emulator
```

Acesse `http://localhost:5173/?tab=portal&token=0123456789abcdef0123456789abcdef` para testar o encaminhamento fictício. Para iniciar a suíte completa de segurança, use `npm run emulators:security`; o comando sobe e encerra os emuladores automaticamente. O Emulator UI fica em `http://localhost:4000`.

Contas do Emulator (não funcionam em Firebase hospedado):

| Papel | E-mail | Senha de demonstração |
| --- | --- | --- |
| Gestora | `gestora@demo.ceeap.test` | `DemoSenha2026!` |
| Recepção | `recepcao@demo.ceeap.test` | `DemoSenha2026!` |
| Profissional Fono | `fono@demo.ceeap.test` | `DemoSenha2026!` |
| Profissional Psicologia | `psicologia@demo.ceeap.test` | `DemoSenha2026!` |

O front-end conecta somente a `127.0.0.1` quando `VITE_USE_FIREBASE_EMULATORS=true`. Esse setup é local no computador; não hospeda um Firebase de teste e não permite o acesso do celular pela rede.

## App Check e migração de produção

Em um projeto Firebase hospedado, configure o provedor reCAPTCHA Enterprise do App Check e preencha `VITE_FIREBASE_APPCHECK_SITE_KEY`. `VITE_FIREBASE_FUNCTIONS_REGION` precisa corresponder à região das Cloud Functions.

A migração real não roda automaticamente. O comando local `npm run migration:dry-run` só apresenta o plano no Emulator. Uma migração hospedada exige backup, janela de manutenção e revisão do dry-run; para aplicar, use explicitamente `npm --prefix functions run migrate -- --project-id <projeto> --org-id <org> --apply` depois de confirmar o destino e a cópia de segurança. O modo `--apply` faz preflight de todos os documentos e sai com erro sem gravar se encontrar conflitos; se uma mudança concorrente gerar conflito depois do preflight, não publique as novas regras e rode novamente após revisar o relatório. Não faça deploy das regras/funções antes da migração e configuração do App Check.

## Scripts úteis

```bash
npm run build     # build de produção
npm run preview   # serve o build localmente
npm test          # testes (Vitest)
npm run test:firestore-rules # testes de autorização no Firestore Emulator
npm run test:portal-backend  # testes do portal e das Callables nos emuladores
```

## Regras do Firestore

O arquivo `firestore.rules` define o modelo de acesso (papéis `gestora` /
`profissional` e portal de envio). Faça o deploy com o Firebase CLI:

```bash
firebase deploy --only firestore:rules
```
