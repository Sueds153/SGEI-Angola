# Plano de implementação: Conta e assinatura Xianyu V1

Especificação: [`spec-xianyu-membership.md`](spec-xianyu-membership.md)

## Visão geral

Reforçar primeiro a fronteira entre contas de cliente e de administrador; depois introduzir medição mensal e reservas de crédito seguras; por fim, separar pedidos de pagamento da assinatura activa e actualizar a experiência de pesquisa/conta. A pesquisa gratuita fica em duas pesquisas novas por dia, a cache não consome crédito e os planos mantêm os preços actuais com créditos mensais.

## Decisões de arquitectura

- **AUTH:** manter as páginas existentes `/conta` e `/admin/login`, mas autenticar e autorizar pelo papel esperado no servidor. Remover o atalho de superadministrador fixo. Manter os hashes e sessões existentes compatíveis; as credenciais administrativas expostas serão rodadas fora do código antes da publicação.
- **Medição:** usar registos de utilização no Postgres como fonte única de verdade, com período/limite e operações atómicas/idempotentes. Não manter saldo apenas no browser ou num `Map` de memória.
- **Pesquisas:** consultar a cache elegível antes de exigir crédito. Para pesquisa nova, criar reserva durável antes de chamadas externas; liquidar se houve consulta real, libertar em falha/demo. Consolidar pedidos simultâneos da mesma conta e chave de pesquisa quando possível.
- **Assinaturas/pagamentos:** separar pedido de pagamento pendente do plano actualmente activo. A confirmação manual do administrador cria/renova o período e atribui o saldo; não introduzir gateway ou renovação automática nesta versão.
- **Compatibilidade:** criar migrações aditivas e preservar assinaturas existentes, convertendo os limites diários legados para um estado de transição definido antes da migração. Não apagar histórico nem dados de utilização.
- **Interface:** não mostrar o login de administrador no percurso normal de compra; após registo/login de cliente, regressar à opção seleccionada. Mostrar saldo e datas em Português de Portugal, com fluxo mobile-first.

## Sequência e tarefas

### Fase 1 — Fronteira de identidade

1. Separar autenticação cliente/admin e remover a credencial fixa.
2. Fortalecer registo e limite de tentativas partilhado entre instâncias.

**Checkpoint:** testes provam que login de cliente não cria sessão admin, admin não compra como cliente, e nenhum fluxo depende da credencial removida.

### Fase 2 — Medição e créditos

3. Adicionar modelo/migração de períodos e eventos de utilização.
4. Implementar reserva, liquidação, devolução e cache gratuita de forma concorrente e idempotente.

**Checkpoint:** testes paralelos não ultrapassam saldo; erros e resultados de demonstração não debitam; cache funciona mesmo com saldo novo esgotado.

### Fase 3 — Pedidos de pagamento e plano

5. Separar pedidos de pagamento de assinatura activa e auditar decisões administrativas.
6. Aplicar sessão/customer-role e estado correcto nos endpoints de conta e administração.

**Checkpoint:** pedir upgrade não desactiva assinatura activa; só aprovação administrativa atribui créditos; expiração regressa ao plano gratuito.

### Fase 4 — Interface e lançamento

7. Actualizar painel de pesquisa/conta com dois créditos grátis diários, saldo mensal, estados e percurso após login.
8. Verificar percurso completo, segurança e layout mobile; executar TypeScript, build e Playwright conforme as instruções do projecto.

## Riscos e mitigação

| Risco | Impacto | Mitigação |
|---|---|---|
| Credencial de administrador no histórico/código | Acesso administrativo indevido | Remover bypass, rodar credencial fora do repositório antes do deploy e confirmar login admin com nova credencial |
| Migração de limites diários para mensais | Bloqueio indevido ou bónus inesperado | Migração aditiva, regra de transição testada e verificação de dados antes/depois |
| Concorrência entre pesquisas | Custos externos sem crédito ou cobranças duplicadas | Reserva atómica, idempotency key e testes concorrentes |
| Pagamento manual | Espera do cliente pela activação | Estado transparente, referência e auditoria; gateway fica fora do âmbito até ser escolhido |
| Utilizadores existentes com palavra-passe fraca | Bloqueio ao impor mínimo no login | Aplicar mínimo a novas/alteradas; preservar autenticação legada até fluxo seguro de alteração e rotação administrativa |

## Verificação

- Regressão unitária da lógica de períodos, cache, reserva e contagem.
- Regressão API para papéis, sessões, pedidos de pagamento e aprovação.
- Teste concorrente com saldo menor que o número de pedidos.
- Teste visual mobile-first para pesquisa, conta e os dois percursos de login.
- `npx tsc --noEmit`, `npx next build`, `npx playwright test`.

## Questões fora do bloqueio

- Integração de pagamento automático requer escolha de fornecedor, credenciais e contrato; fica adiada.
- OTP obrigatório requer fornecedor e decisão de fricção; não é introduzido sem essa escolha.
- A conta administrativa actual tem de receber credencial nova fora do código antes da publicação.
