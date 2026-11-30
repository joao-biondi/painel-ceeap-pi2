# Plano de Implementação: Endurecimento de Segurança do Painel CEEAP PI2

> Para executores agentes: usar superpowers:executing-plans após a escolha do método. Cada tarefa tem ciclo de teste e commit local na branch.

**Objetivo:** Corrigir os achados da auditoria na branch codex/security-hardening, incluindo portal, permissões, dependências, migração e um Firestore Emulator com dados fictícios versionados.

**Arquitetura:** Encaminhamentos e anexos passam por Cloud Functions Callable com validação de token, App Check e limite por token. O Firestore separa registros operacionais de fichas privadas e mantém frequência/histórico sob o aluno. Um fixture em Git inicializa o Emulator; a migração real fica dry-run por padrão.

**Stack:** React, TypeScript, Firebase Web SDK 13.4.0, Cloud Functions for Firebase 7.4.0, Firebase Admin 14.5.1, Firestore Rules, Vitest, Rules Unit Testing e Firebase Emulator Suite.

**Spec:** docs/superpowers/specs/2026-11-28-security-hardening-design.md

## Restrições globais

- Gestora: acesso organizacional completo.
- Recepção: lê dados operacionais e frequência, e grava frequência; não lê fichas, PDFs assinados ou histórico.
- Profissional: lê apenas alunos vinculados; pode alterar agenda própria, status da própria área e observações clínicas; frequência e histórico limitados a alunos vinculados.
- Portal: sessão Firebase anônima, App Check, token escolar válido, instituição vinculada ao token; sem escrita Firestore direta.
- Quotas por token e operação: encaminhamentos e anexos têm contadores independentes de 20 por hora e 100 por dia.
- Campos sensíveis e hash SHA-256 do token em orgs/{orgId}/fichas/{alunoId}; nunca guardar token bearer puro. Frequência e histórico em subcoleções do aluno.
- Cada frequência inclui `scope: "student-frequency"` e `orgId`, validados em relação ao caminho do aluno; leituras usam a subcoleção do aluno, sem collection-group.
- Migração dry-run por padrão; somente --apply grava. Não rodar em projeto real.
- Emulator usa apenas project ID demo-ceeap-pi2 e fixture sintético; sem credenciais, IDs ou dados reais.
- Firebase Emulator do Firestore requer Java 21 ou superior; Functions usam Node.js 22.
- App Check obrigatório em produção; bypass permitido somente no runtime do Functions Emulator. Região das funções deve ser configurada para coincidir com a região do Firestore.
- Dependências alvo: xlsx-0.20.3 do CDN oficial, jsPDF 4.2.1, AutoTable 5.0.9, Firebase 13.4.0, Rules Unit Testing 6.0.0 e Firebase CLI 15.37.0.
- Emulator fica apenas em localhost no projeto demo-ceeap-pi2; não há modo LAN, site remoto ou teste no celular nesta branch.
- Nenhuma regra/função será publicada e nenhum banco real será migrado ou alterado.

## Foco de revisão

1. Token ausente, inválido ou de outra escola não cria registro nem anexo. Teste: portal-token tests da Task 4.
2. Recepção não lê ficha/histórico; profissional sem vínculo não lê aluno e profissional vinculado não muda vínculo/identidade. Testes: regras da Task 5.
3. Submissões concorrentes respeitam as janelas de 20/hora e 100/dia por token. Teste: rate-limit tests da Task 4.
4. Migração sem --apply não escreve; aplicar duas vezes não duplica nem perde dados. Testes: migração da Task 8.
5. Seed não pode tocar projeto real nem conter dados pessoais. Testes: fixture guard da Task 8.

---

### Task 0: Registrar o desenho e o plano aprovados

**Arquivos:**
- Adicionar: docs/superpowers/specs/2026-11-28-security-hardening-design.md
- Adicionar: docs/superpowers/plans/2026-11-28-security-hardening.md

- [ ] Adicionar os dois documentos à stage.
- [ ] Executar git diff --cached --check.
  - Esperado: nenhuma quebra de whitespace.
- [ ] Commit: docs: record approved security design and plan.
### Task 1: Corrigir dependências vulneráveis e validar o importador

**Arquivos:**
- Modificar: package.json
- Modificar: package-lock.json
- Modificar: src/lib/importacao.ts
- Criar: tests/security/dependency-policy.test.ts
- Criar: src/lib/importacao.test.ts

**Interfaces produzidas:**
- O importador continua exportando lerArquivoComoTexto(arquivo: File): Promise<string>.
- O manifesto fixa as versões seguras listadas em Restrições globais.

- [ ] **Passo 1: Escrever teste de política das dependências**
  - Teste auditedDirectDependenciesUsePatchedVersions verifica o URL do tarball xlsx 0.20.3, jsPDF >=4.2.1 e AutoTable >=5.0.9.
  - Executar npm test -- tests/security/dependency-policy.test.ts.
  - Esperado: FAIL contra package.json atual.
- [ ] **Passo 2: Registrar o baseline**
  - Executar npm audit.
  - Esperado: comando falha com os avisos já identificados em xlsx, jsPDF e transitivas.
- [ ] **Passo 3: Atualizar dependências**
  - Usar o tarball oficial https://cdn.sheetjs.com/xlsx-0.20.3/xlsx-0.20.3.tgz.
  - Atualizar jsPDF para 4.2.1 e AutoTable para 5.0.9.
  - Atualizar Firebase para 13.4.0 e aplicar npm audit fix sem --force para transitivas compatíveis.
- [ ] **Passo 4: Testar compatibilidade do importador**
  - Teste lerArquivoComoTexto_lêPlanilhaXlsx converte um workbook em memória com duas abas e preserva as linhas esperadas.
  - Executar npm test -- src/lib/importacao.test.ts.
  - Esperado: PASS.
- [ ] **Passo 5: Verificar e commit**
  - Executar npm test e npm audit.
  - Esperado: testes passam e não há advisories reportados.
  - Commit: security: upgrade vulnerable frontend dependencies.

### Task 2: Criar o harness do Emulator e o smoke test

**Arquivos:**
- Modificar: firebase.json
- Modificar: package.json
- Modificar: .gitignore
- Criar: tests/security/firestore-emulator-smoke.test.ts

**Interfaces produzidas:**
- Projeto fixo do Emulator: demo-ceeap-pi2.
- npm run test:firestore-smoke verifica carregamento das regras locais.

- [ ] **Passo 1: Escrever o smoke test**
  - Teste emulatorLoadsLocalRulesAndDeniesUnauthenticatedRead inicializa RulesTestEnvironment com o conteúdo de firestore.rules e tenta ler orgs/ceeap-santa-helena/alunos/aluno-inexistente sem autenticação.
  - Executar o teste só depois de configurar o emulator.
- [ ] **Passo 2: Configurar Firebase CLI e Emulator**
  - Adicionar firebase-tools 15.37.0 e @firebase/rules-unit-testing 6.0.0.
  - Configurar Auth e Firestore nos ports 9099 e 8080, Emulator UI 4000 e project demo-ceeap-pi2.
  - Configurar test para src/lib/ e dependency-policy.test.ts; manter testes Emulator fora da suite unitária.
  - Ignorar .firebase, logs do Firebase e export data gerado.
- [ ] **Passo 3: Executar o smoke test e a suite unitária**
  - Executar npm run test:firestore-smoke e npm test.
  - Esperado: smoke passa, prova que as regras locais foram carregadas e que leitura anônima é negada; suite unitária passa.
- [ ] **Passo 4: Commit**
  - Commit: test: add local Firestore emulator harness.
### Task 3: Modelar os dados operacionais e privados

**Arquivos:**
- Modificar: src/types/dominio.ts
- Criar: src/lib/alunos-dados.ts
- Criar: src/lib/alunos-dados.test.ts

**Interfaces produzidas:**
- AlunoOperacional contém nome, instituição, necessidades, status, vínculos, agenda e arquivamento.
- FichaAluno contém ficha, observações, prioridade, motivo, telefone, ficha assinada e SHA-256 do token escolar.
- separarDadosAluno(dados: Partial<Aluno>): { operacional: Partial<AlunoOperacional>; ficha: Partial<FichaAluno> }.
- combinarDadosAluno(operacional: AlunoOperacional, ficha?: Partial<FichaAluno>): Aluno.

- [ ] **Passo 1: Escrever testes puros de particionamento**
  - Teste separarDadosAluno_moveCamposPrivados verifica cada campo sensível fora de operacional.
  - Teste combinarDadosAluno_semFicha usa defaults null/vazios sem lançar exceção.
  - Executar npm test -- src/lib/alunos-dados.test.ts.
  - Esperado: FAIL porque as funções ainda não existem.
- [ ] **Passo 2: Implementar tipos e mapeadores**
  - Definir AlunoOperacional e FichaAluno e implementar as duas funções.
  - Executar os testes unitários.
  - Esperado: PASS e nenhum campo privado em operacional.
- [ ] **Passo 3: Commit**
  - Commit: refactor: separate operational student data from private fichas.

### Task 4: Construir o backend seguro do portal

**Arquivos:**
- Criar: functions/package.json
- Criar: functions/package-lock.json
- Criar: functions/tsconfig.json
- Criar: functions/src/portal-schema.ts
- Criar: functions/src/portal-schema.test.ts
- Criar: functions/src/portal-service.ts
- Criar: functions/src/portal-service.test.ts
- Criar: functions/src/callable-flow.test.ts
- Criar: functions/src/rate-limit.ts
- Criar: functions/src/rate-limit.test.ts
- Criar: functions/src/runtime-options.ts
- Criar: functions/src/runtime-options.test.ts
- Criar: functions/.env.example
- Criar: functions/.env.demo-ceeap-pi2
- Modificar: .gitignore
- Criar: functions/src/index.ts
- Modificar: firebase.json
- Modificar: package.json

**Interfaces produzidas:**
- PortalCaller: { uid: string; signInProvider: string }.
- createPortalService({ db, orgId, now }): { submitPortalReferral(caller, input), attachSignedReferral(caller, input), deleteStudentRecord(caller, alunoId) }.
- parsePortalReferral(input: unknown): PortalReferralInput.
- submitPortalReferral Callable recebe token e referral, retorna alunoId.
- attachSignedReferral Callable recebe token, alunoId e PDF validado.
- deleteStudentRecord Callable exige gestora e exclui recursivamente dados aninhados.

- [x] **Passo 1: Escrever e executar RED para validação**
  - portal-schema.test.ts cobre campos extras, instituição ausente, necessidades inválidas, texto acima do limite, base64 inválido e PDF maior que 500 KB.
  - Executar npm test -- functions/src/portal-schema.test.ts.
  - Esperado antes da implementação: FAIL porque portal-schema não existe.
- [x] **Passo 2: Implementar schema validado**
  - Parser estrito allowlist, campo nome/instituição obrigatório, ao menos uma necessidade, strings limitadas, observacoes igual a ficha.sintese.
  - PDF exige MIME data URL PDF, magic bytes %PDF- e limite de 500 KB.
  - Executar o teste de schema; esperado PASS.
- [x] **Passo 3: Escrever testes do serviço/Callable e preparar o Emulator**
  - portal-service.test.ts cobre token válido, token inexistente, instituição divergente, token revogado/diferente no anexo, aluno aceito e exclusão não gestora.
  - rate-limit.test.ts cobre 20/hora, 100/dia, janelas UTC, limites e chamadas concorrentes.
  - runtime-options.test.ts exige App Check fora do emulator e permite bypass apenas quando FUNCTIONS_EMULATOR=true.
  - callable-flow.test.ts chama funções via Auth/Functions Emulator com usuário anônimo e verifica resposta/documentos.
  - Criar functions/package.json com firebase-functions 7.4.0, firebase-admin 14.5.1, TypeScript e Node 22; criar build e scripts de teste raiz para os caminhos de serviço e Callable.
  - Adicionar source Functions e portas de emulador ao firebase.json.
  - Executar npm test -- functions/src/portal-service.test.ts functions/src/rate-limit.test.ts functions/src/runtime-options.test.ts functions/src/callable-flow.test.ts.
  - Esperado: schema continua verde; testes novos falham por serviços/opções ainda ausentes, não por imports ou dependências.
- [x] **Passo 4: Implementar serviços e callables**
  - Exigir App Check em produção e auth.firebase.sign_in_provider igual a anonymous nos endpoints externos.
  - Validar token em orgs/{orgId}/tokens/{token}; instituição precisa coincidir.
  - Escrever aluno/ficha em transação. Guardar SHA-256(token), nunca bearer puro.
  - Contadores UTC por hash de token e operação em transação; limites lidos de PORTAL_MAX_PER_HOUR/PER_DAY com defaults 20/100 para cada operação; rejeitar 21/hora ou 101/dia com resource-exhausted; maxInstances=10.
  - Anexo só modifica ficha assinada de aluno ainda novo se token vigente e hash coincidente.
  - Exclusão exige gestora e apaga aluno, ficha e subcoleções por recursiveDelete.
- [x] **Passo 5: Verificar GREEN e build**
  - Executar npm run test:portal-service, npm run test:portal-callables e npm --prefix functions run build.
  - test:portal-service inicia apenas o Firestore Emulator; runtime-options.test.ts roda pelo Vitest sem emulator.
  - Esperado: schema/service/rate/runtime/callable tests passam e funções compilam.
- [x] **Passo 6: Commit**
  - Commit: feat: validate portal writes through Firebase Functions.
### Task 5: Implementar regras Firestore por papel

**Arquivos:**
- Modificar: firestore.rules
- Criar: tests/security/firestore-rules.test.ts
- Criar: tests/security/firestore-test-data.ts

**Interfaces consumidas:**
- AlunoOperacional/FichaAluno da Tarefa 3.
- Caminhos fichas, frequência e histórico da Tarefa 4.
- Harness local da Tarefa 2.

- [x] **Passo 1: Escrever os testes RED de autorização**
  - Tests: anonymous cannot create directly; reception reads operational/attendance but cannot write student or read ficha/history; assigned professional reads linked student/ficha/frequency/history; unassigned professional fails; professional cannot change assignment; manager can list/manage users.
  - Executar npm run test:firestore-rules contra as regras atuais.
  - RED observado: 7 dos 8 grupos falharam contra as regras anteriores; escrita anônima, leitura global de histórico e edição ampla por profissional foram aceitas indevidamente.
- [x] **Passo 2: Aplicar a matriz e os allowlists**
  - usuarios: gestora lista/grava; cada usuário pode get apenas do próprio perfil.
  - alunos: gestora/recepção leem operacional; profissional lê apenas vínculo; profissional não muda identidade, necessidades ou assignments.
  - fichas: gestora full; profissional vinculada lê/edita observações autorizadas; recepção/anônimo sem acesso direto.
  - frequencia: gestora/recepção read/create/update; profissional permitido apenas pelo aluno na path; documentos exigem escopo, organização e profissional compatível com os vínculos.
  - frequency só lê por `orgs/{orgId}/alunos/{alunoId}/frequencia`; sem wildcard de collection-group para bloquear registros em caminhos inesperados.
  - historico: gestora lê tudo; profissional vinculado lê/cria; autorUid deve ser request.auth.uid; update/delete sempre negados; recepção sem acesso.
  - tokens: get autenticado, gestão lista/grava.
  - bloquear write anônimo direto em alunos/fichas; recepção não grava alunos/fichas; revisar regras wildcard sobrepostas, pois permissões Firestore são combinadas por OR.
- [x] **Passo 3: Verificar GREEN**
  - Executar npm run test:firestore-rules.
  - Esperado: todos os testes permitidos passam e todos os indevidos são negados.
  - Resultado original: 9 testes passaram; a revisão final acrescentou negações para caminhos inesperados e consultas globais de frequência, elevando a matriz atual para 10 testes de regras.
- [x] **Passo 4: Commit**
  - Commit: security: enforce role and student scoped Firestore rules.
### Task 6: Integrar portal e dados privados na aplicação

**Arquivos:**
- Criar: src/lib/portal-api.ts
- Criar: src/lib/portal-api.test.ts
- Criar: src/types/portal.ts
- Criar: src/lib/repositorio-alunos-firestore.ts
- Criar: src/lib/repositorio-frequencia-firestore.ts
- Criar: src/hooks/use-fichas.ts
- Criar: src/hooks/use-historico-aluno.ts
- Criar: tests/security/firestore-repositories.test.ts
- Modificar: src/lib/firebase.ts
- Modificar: src/lib/auth.ts
- Modificar: src/vite-env.d.ts
- Modificar: .env.example
- Modificar: src/lib/repositorios.ts
- Modificar: src/types/dominio.ts
- Modificar: firestore.indexes.json
- Modificar: package.json
- Modificar: eslint.config.js
- Modificar: functions/src/index.ts
- Modificar: functions/src/portal-service.ts
- Modificar: functions/src/rate-limit.ts
- Modificar: functions/src/runtime-options.ts
- Modificar: functions/src/runtime-options.test.ts
- Modificar: src/components/tela-portal-escola.tsx
- Modificar: src/components/modal-editar-aluno.tsx
- Modificar: src/components/tela-alunos.tsx
- Modificar: src/lib/exclusao-aluno.ts
- Modificar: src/painel-app.tsx

**Interfaces produzidas:**
- EnvioPortal em src/types/portal.ts é o DTO do browser.
- enviarEncaminhamento(token: string, referral: EnvioPortal): Promise<{ alunoId: string }>.
- anexarFichaAssinada(token: string, alunoId: string, arquivo: FichaAssinada): Promise<void>.

- [x] **Passo 1: Escrever testes do cliente e dos repositórios**
  - portal-api envia somente token e payload previsto para Callable e devolve alunoId.
  - Testar token ausente, erro do servidor e anexo encaminhado para o aluno informado.
  - Executar npm test -- src/lib/portal-api.test.ts.
  - RED observado: portal-api não existia; os testes dos repositórios falharam por módulos ausentes. GREEN: 5 testes do cliente e 3 testes de repositório passam.
- [x] **Passo 2: Implementar App Check e conexão do Emulator**
  - Inicializar App Check antes de Auth/Firestore/Functions em produção.
  - Conectar Auth, Firestore e Functions ao Emulator somente com VITE_USE_FIREBASE_EMULATORS=true; aceitar apenas demo-ceeap-pi2.
  - Anonymous portal session skips team profile reads and staff-only listeners.
- [x] **Passo 3: Implementar repositório composto**
  - Criar aluno operacional e ficha em batch com o mesmo alunoId.
  - Atualizações particionam campos entre aluno e ficha; listeners de fichas só ativam para gestora/profissional.
  - Profissional recebe fichas dos IDs retornados por query profissionalIds array-contains; recepção nunca consulta fichas.
  - Todas as funções/roles leem frequência por subcoleções de alunos; gestora/recepção enumeram alunos e profissionais observam apenas os vinculados.
  - Não consultar o grupo global `frequencia`: regras recursivas poderiam revelar um documento marcado fora do caminho de aluno esperado.
  - Writers/migração sempre definem os marcadores scope/orgId e as regras comparam esses valores ao caminho.
- [x] **Passo 4: Integrar telas**
  - TelaPortalEscola exige token válido e chama portal-api; remove fallback de envio manual sem token.
  - PainelApp usa repositório composto; sem writes anônimos diretos.
  - Modal do aluno limita profissionais a agenda própria, status da especialidade e observações; recepção fica só leitura de dados operacionais.
  - Histórico é consultado na subcoleção do aluno apenas ao abrir o modal.
  - Exclusão chama deleteStudentRecord para limpar dados aninhados.
- [x] **Passo 5: Testar e commit**
  - Executar testes portal-api/repositórios/backend, npm run typecheck, npm test, npm run lint, npm run build e npm run test:firestore-rules.
  - Esperado: testes passam e telas existentes continuam usando o modelo composto.
  - Resultado após revisão: portal-api 5/5; regras e repositórios 13/13; backend 25/25 + Callable 2/2; typecheck/lint/build passam.
  - Commit: feat: connect portal and private data flows.

### Task 7: Endurecer criação de usuários na aba Acessos

**Arquivos:**
- Modificar: src/components/tela-usuarios.tsx
- Modificar: src/lib/gestao-usuarios.ts
- Criar: src/lib/gestao-usuarios.test.ts

**Interfaces produzidas:**
- criarUsuarioComLogin recebe nome, email, papel e profissionalId; não recebe senha humana.
- gerarSenhaInicial(): string usa crypto.getRandomValues.

- [x] **Passo 1: Escrever testes de credencial**
  - Testar comprimento/aleatoriedade da senha gerada.
  - Testar envio do password-reset email e rollback de Auth/profile se envio falhar.
  - Executar npm test -- src/lib/gestao-usuarios.test.ts.
  - RED observado: os 4 testes falharam porque não havia gerador seguro, envio de reset nem rollback.
- [x] **Passo 2: Implementar fluxo**
  - Remover campo e estado de senha; criar senha aleatória de 32 bytes em hex.
  - Criar usuário no Auth secundário, gravar perfil pela sessão gestora e enviar reset email pela sessão principal.
  - Se a etapa de reset falhar, apagar perfil e usuário recém-criados antes de reportar erro.
  - Exibir confirmação sem revelar a senha; informar que o link foi enviado.
- [x] **Passo 3: Verificar e commit**
  - Executar testes da gestão de usuários, npm run typecheck e npm run build.
  - Resultado: 4 testes da gestão; 75 testes unitários no total; typecheck, lint e build passam.
  - Commit: security: require password reset for new accounts.
### Task 8: Migrar dados antigos com segurança e versionar a demo

**Arquivos:**
- Criar: functions/scripts/migrate-sensitive-data.mjs
- Criar: functions/scripts/seed-emulator.mjs
- Criar: functions/test/migration.test.ts
- Criar: emulator/seed-data.json
- Criar: .env.emulator.example
- Modificar: functions/package.json
- Modificar: package.json
- Modificar: README.md
- Modificar: .gitignore

- [x] **Passo 1: Escrever testes de migração**
  - dryRun_preservaDocumentos verifica zero gravações por padrão.
  - apply_moveFichaFrequenciaHistorico mantém IDs, datas e relações.
  - apply_repeated_isIdempotent verifica segunda execução sem duplicação.
  - seed_rejeitaProjetoNaoDemo garante que o seed só toca demo-ceeap-pi2.
  - Resultado RED: os testes falhavam porque os scripts de migração e seed não existiam.
- [x] **Passo 2: Implementar migração**
  - Percorrer legacy alumnos/frequencia/historico; copiar conteúdo para fichas/{alunoId}, alunos/{alunoId}/frequencia e alunos/{alunoId}/historico; marcar frequência com escopo e orgId.
  - Fazer dry-run por padrão e exigir --apply.
  - Aplicar com preflight: se existir conflito, sair sem gravar; relatar conflitos sem sobrescrever ficha existente.
- [x] **Passo 3: Implementar fixture sintético**
  - Criar contas Auth demo para gestora, recepção e dois profissionais.
  - Criar escolas, tokens, alunos linked/unlinked, fichas, frequency e history.
  - Incluir logins somente para Emulator no README; não usar dados reais.
- [x] **Passo 4: Documentar setup**
  - npm run emulators:start inicia Auth/Firestore/Functions em localhost no demo.
  - npm run emulators:seed recarrega fixture fictício.
  - npm run emulators:security executa suite e encerra emuladores.
  - .env.emulator.example usa apenas credenciais dummy e project demo-ceeap-pi2; README explica copiar para .env.emulator e rodar Vite com mode emulator.
  - Documentar contas locais fictícias, Java 21+, App Check de produção e rollout com janela de manutenção.
- [x] **Passo 5: Executar testes de migração e seed**
  - Executar npm run emulators:security e npm run emulators:seed.
  - Esperado: fixture carregado apenas no demo; migration dry-run não grava; apply/re-run é idempotente.
  - Resultado: emulators:security 47/47; migration 7/7; seed local carregou 4 contas e 17 documentos; dry-run reportou 0 gravações.
- [x] **Passo 6: Commit**
  - Commit: feat: add Firestore emulator fixture and safe migration tools.

### Task 9: Verificação final da branch

**Arquivos:**
- Modificar: README.md, se as instruções finais mudarem.

- [x] Executar npm test. (75 testes passaram.)
- [x] Executar npm run typecheck.
- [x] Executar npm run lint.
- [x] Executar npm run build. (Build passou; Vite ainda informa bundle Firebase acima de 500 KB e import dinâmico ineficaz.)
- [x] Executar npm run emulators:security com demo-ceeap-pi2. (47 testes passaram após correções da revisão.)
- [x] Executar npm audit e npm audit --omit=dev. (0 vulnerabilidades em produção; 14 moderadas em dependências de desenvolvimento do Firebase CLI, cujo fix automático exigiria downgrade major.)
- [x] Executar git diff --check e revisar git status.
- [x] Confirmar que fixture, env example e logs não contêm dados/credenciais reais. (Guard de fixture passou; seed foi limitado aos emuladores localhost do projeto demo.)
- [x] Não fazer deploy, rodar migração real, push ou merge.
- [x] Revisão independente da branch: nenhum Critical/Important/Minor restante; monitorar o volume de listeners por aluno em dataset real.
- [x] Commit final: docs: document security hardening and emulator workflow.
