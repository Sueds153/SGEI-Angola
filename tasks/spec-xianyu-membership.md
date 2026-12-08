# Especificação: Conta, acesso e assinatura Xianyu — V1

## Objectivo

Transformar a pesquisa Xianyu num serviço com uma experiência gratuita de baixo atrito e planos pagos sustentáveis. Visitantes podem experimentar sem conta; para pedir ou gerir um plano pago é necessária uma conta normal de cliente ImportEasy. O login de administração mantém página e autorização próprias. Nenhum login de cliente pode criar uma sessão de administrador.

## Mapa de capacidades

| Módulo | Responsabilidade | Dependências |
|---|---|---|
| identidade | Registo, login de cliente, login de administrador, sessão e autorização por papel | — |
| medição | Pesquisas gratuitas, créditos mensais, cache gratuita, reserva e devolução de créditos | identidade |
| assinatura | Planos, períodos mensais, pedido, aprovação e expiração | identidade, medição |
| pagamentos | Referências e confirmação manual com estado auditável | identidade, assinatura |
| experiência | Ecrãs de pesquisa, saldo, planos, login/registo e estados de pagamento, mobile-first | identidade, medição, assinatura, pagamentos |

Ordem: identidade → medição → assinatura/pagamentos → experiência e verificação completa.

## Pressupostos desta versão

1. Duas pesquisas novas por dia para visitantes e contas gratuitas; resultados de cache não consomem crédito.
2. Compra exige uma sessão autenticada com papel `customer`; login e operações de administração continuam separados.
3. Mantêm-se os preços existentes (5.000, 12.000 e 25.000 Kz/mês) e os limites propostos passam a 40, 120 e 300 pesquisas novas por mês, respectivamente.
4. Pagamentos continuam com validação manual Multicaixa Express/IBAN; esta versão não integra um novo gateway nem activa renovação automática.
5. Uma pesquisa conta quando há consulta externa real. Falhas de fornecedores e resultados exclusivamente de demonstração não consomem crédito; uma resposta real sem anúncios pode contar, pois a consulta externa ocorreu.
6. Créditos não transitam para o mês seguinte. O saldo e a data de renovação são visíveis antes de comprar.

## Critérios de sucesso

### Identidade e segurança

- Preservar duas entradas distintas: cliente normal em `/conta` e administrador em `/admin/login`.
- O servidor valida o papel esperado em cada percurso. Credenciais de cliente nunca emitem sessão `admin`; endpoints de administração continuam a exigir `requireAdmin`.
- Remover o acesso de superadministrador baseado numa credencial fixa no código e a lógica de runtime que repõe palavra-passe/papel.
- Manter autenticação de palavra-passe com hash, aumentar o mínimo para uma palavra-passe robusta e aplicar limite de tentativas partilhado entre instâncias.
- Exigir sessão de cliente para pedir plano, ver detalhes pessoais da assinatura ou consultar saldo pago; uma sessão administrativa não pode comprar como cliente.
- Não incluir segredos em código, migrações, logs, especificação ou respostas de API. A credencial que já esteve no código tem de ser rodada antes da publicação.

### Uso gratuito e créditos

- Visitante e conta gratuita dispõem de duas pesquisas novas por dia, com identidade anónima persistente e controlos de abuso; iniciar sessão não repõe o saldo diário já usado.
- Resultados em cache são devolvidos sem consumir crédito, mesmo quando o limite diário/mensal de novas pesquisas foi atingido.
- Plano activo oferece 40/120/300 pesquisas novas por período mensal, conforme Básico/Pro/Revendedor.
- Uma reserva atómica impede que pedidos simultâneos ultrapassem o saldo. A mesma pesquisa simultânea não deve lançar várias chamadas pagas quando pode ser consolidada.
- Devolver a reserva se a pesquisa falhar sem resultados reais; não cobrar pesquisas demonstrativas.
- O utilizador vê plano, saldo restante e data de renovação/expiração em `/conta`; mensagens de limite oferecem opções claras de upgrade ou pacote avulso sem cobrança surpresa.
- A UI é mobile-first, em Português de Portugal, sem mostrar termos internos chineses, e mantém os logins de cliente e administrador separados.

### Assinatura e confirmação

- O cliente escolhe um plano, inicia sessão ou cria conta e regressa ao plano seleccionado sem perder o contexto.
- Criar um pedido pendente não cancela nem substitui a assinatura activa; guardar pedidos/histórico de pagamento separadamente da concessão de acesso.
- Só a confirmação administrativa explícita activa créditos e período. A aprovação, rejeição, cancelamento e expiração ficam auditados com actor e data.
- Uma assinatura expirada regressa ao limite gratuito, sem cobrar automaticamente.

## Tecnologia e estrutura

- Next.js App Router, TypeScript, Drizzle ORM e Neon Postgres existentes.
- Lógica de identidade em `src/lib/auth.ts` e `src/app/api/auth/`.
- Pesquisa e medição em `src/lib/xianyu/`, `src/app/api/search/xianyu/` e schema/migrações Drizzle.
- Assinatura em `src/app/api/xianyu/subscription/`, administração em `src/app/api/admin/xianyu/subscriptions/` e UI em `src/components/account/` e `src/components/search/`.
- Testes de regressão em `tests/`; não substituir `tasks/plan.md` nem `tasks/todo.md`, que pertencem a outra tarefa ainda incompleta.

## Estilo de implementação

Validar papel, saldo e estado no servidor; não confiar em campos de papel ou plano enviados pelo browser. Usar consultas parametrizadas, transacções e operações idempotentes para saldo e aprovação.

```ts
if (!session || session.role !== "customer") {
  return NextResponse.json({ error: "Inicia sessão como cliente." }, { status: 401 });
}
```

## Estratégia de testes

- Testes unitários para cálculo de períodos, créditos, cache gratuita, reserva/devolução e transição de plano.
- Testes de API com sessões de cliente/admin: cliente não acede a administração; admin não compra como cliente; pedidos pendentes não revogam plano activo.
- Testes concorrentes para confirmar que duas pesquisas não gastam mais créditos do que o saldo.
- Teste mobile-first da pesquisa e da página de conta em viewport pequeno.
- Verificações antes de publicar: `npx tsc --noEmit`, `npx next build` e `npx playwright test`.

## Limites

- Sempre: aplicar autorização server-side, guardar eventos de pagamento/administrador em auditoria, limitar input e nunca mostrar dados de outro cliente.
- Pedir confirmação antes de: escolher/adicionar um gateway, alterar preços, tornar OTP obrigatório ou alterar a política de renovação aprovada nesta especificação.
- Nunca: guardar credenciais fixas no código, permitir que o browser atribua papel/plano, activar um plano só porque o cliente submeteu um pedido, ou apresentar dados de demonstração como anúncios reais.

## Fora do âmbito desta versão

- Cobrança automática, renovação automática, reembolsos automáticos e integração com gateway; dependem da escolha e credenciais do fornecedor.
- OTP/SMS/e-mail obrigatório para todas as pesquisas; evitar novo passo até se escolher fornecedor e medir abuso.
- Alterar preços ou converter assinatura em compra de produtos/importações.

## Questões em aberto

- Nenhuma para produzir a especificação V1. A publicação continua condicionada à rotação externa da credencial de administrador que esteve no código.
