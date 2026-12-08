# Tarefas — Conta e assinatura Xianyu V1

## Fase 1: Identidade

### [x] 1. Separar os logins e remover a credencial fixa de administrador

- **Aceitação:** `/conta` só autentica contas `customer`; `/admin/login` só autentica contas `admin`; sessão e endpoints verificam o papel no servidor; desaparece o bootstrap que cria/redefine um superadministrador por credencial no código.
- **Verificação:** testes de autenticação/API cobrem ambos os sentidos da separação e a ausência do bypass.
- **Ficheiros previstos:** `src/lib/auth.ts`, `src/app/api/auth/login/route.ts`, testes de auth.

### [x] 2. Reforçar registo e limitar tentativas de login entre instâncias

- **Aceitação:** novas palavras-passe cumprem o mínimo robusto; utilizadores antigos não ficam bloqueados sem um fluxo seguro de actualização; o bloqueio de tentativas usa estado partilhado no Postgres e respeita admin/cliente.
- **Verificação:** testes de validação, bloqueio, expiração do bloqueio e autenticação legada.
- **Ficheiros previstos:** `src/app/api/auth/register/route.ts`, `src/app/api/auth/login/route.ts`, schema/migração de tentativas, testes.

## Fase 2: Medição

### [x] 3. Criar modelo mensal de utilização e créditos

- **Aceitação:** plano gratuito e planos pagos têm limites por período definidos no servidor; registos antigos são preservados; migração não apaga assinaturas/utilização.
- **Verificação:** testes de período, limites e migração/regras de transição.
- **Ficheiros previstos:** `src/db/schema-xianyu.ts`, nova migração Drizzle, `src/lib/xianyu/types.ts`, testes de domínio.

### [x] 4. Reservar e liquidar créditos sem corridas

- **Aceitação:** duas pesquisas novas gratuitas por dia; resultados em cache são grátis mesmo após esgotar saldo; novas pesquisas reservam saldo uma vez; erro/demo devolve saldo; duplicados concorrentes são idempotentes.
- **Verificação:** testes unitários e de integração concorrente da pesquisa.
- **Ficheiros previstos:** `src/lib/xianyu/access.ts`, `src/lib/xianyu/service.ts`, módulo de medição, testes.

## Fase 3: Assinatura e pagamento

### [x] 5. Separar pedidos pendentes do acesso activo

- **Aceitação:** pedido não revoga plano activo; pedido inclui plano e referência; histórico é preservado; admin aprova/rejeita/cancela com auditoria; apenas aprovação activa os créditos.
- **Verificação:** testes de transição de estados, idempotência e autorização admin.
- **Ficheiros previstos:** schema/migração, `src/app/api/xianyu/subscription/route.ts`, `src/app/api/admin/xianyu/subscriptions/route.ts`, testes.

### [x] 6. Aplicar autorização de cliente e admin a cada endpoint

- **Aceitação:** APIs privadas de assinatura/saldo exigem `customer`; APIs administrativas exigem `admin`; nenhuma submissão do browser atribui papel, preço ou limite.
- **Verificação:** matriz de testes 401/403 para visitante, cliente e admin.
- **Ficheiros previstos:** APIs Xianyu, helpers de auth, testes.

## Fase 4: Experiência e validação

### [x] 7. Actualizar planos, saldo e mensagens mobile-first

- **Aceitação:** preços actuais exibem 40/120/300 créditos por mês; visitante vê a experiência gratuita; compra pede conta cliente e regressa ao plano; cache/consumo, expiração e confirmação manual estão explicados sem surpresa.
- **Verificação:** testes de UI e viewport móvel para pesquisa, conta e login separado.
- **Ficheiros previstos:** `src/lib/xianyu/types.ts`, `src/components/account/XianyuPlanPanel.tsx`, componentes de pesquisa/login, testes.

### [ ] 8. Verificação final e prontidão para publicação

- **Aceitação:** percurso visitante → registo/login cliente → pedido → aprovação admin → crédito activo funciona; não há cross-role auth; layout não transborda em mobile.
- **Verificação:** `npx tsc --noEmit`, `npx next build`, `npx playwright test` e teste browser local. Antes de publicar, confirmar rotação externa da credencial admin.
- **Ficheiros previstos:** testes de fluxo e correcções estritamente necessárias nos módulos anteriores.
