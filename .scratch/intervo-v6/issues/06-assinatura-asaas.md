# 06: Assinatura pelo Asaas

**What to build:** Interface `CobrancaAsaas` com cliente HTTP real e falso. Tela da Assinatura: escolher Plano, ir para o pagamento no Asaas, ver situação e faturas. Webhook `/webhooks/asaas` com eventos idempotentes. Situações `ativa`, `inadimplente` e `suspensa` aplicadas no acesso.

Especificação: `.scratch/intervo-v6/spec.md` (histórias 8, 9 e 11; "Planos e Assinatura"). Referência: eventos e casos de borda do Radar.

**Blocked by:** 04, 05

**Status:** done

- [x] Cliente e assinatura criados no Asaas; link de pagamento aberto no Asaas
- [x] Webhook autenticado por token em tempo constante; evento gravado antes de agir; repetição ignorada
- [x] Pagamento confirmado ou recebido, vencido, estornado, chargeback, assinatura removida
- [x] Suspensa: só o Administrador entra, na tela da Assinatura; formulário público recusa Chamado novo
- [x] E-mail de fatura vencida
- [x] Testes com os payloads de exemplo do Asaas, incluindo ordem trocada
- [x] `GLOSSARY.md`: Assinatura

**Notas da implementação:**

- `assinar` cria o cliente (pede CPF ou CNPJ: o Asaas exige) e a assinatura com `billingType: UNDEFINED`, e manda para o `invoiceUrl` da primeira fatura. No Teste grátis, a primeira fatura vence no fim do teste.
- Webhook em `src/app/webhooks/asaas/route.ts`, com o cabeçalho `asaas-access-token`. Eventos gravados em `eventos_do_asaas`, faturas em `faturas`. A situação da fatura só avança (pendente, vencida, paga, estornada), o que resolve a ordem trocada.
- Inadimplente por 7 dias, depois suspensa pelo `scripts/teste-gratis.mts`. Estorno, chargeback e assinatura removida suspendem na hora.
- Preços em `PLANOS` ainda nulos: nenhum Plano pode ser assinado até defini-los.
- Fora daqui: trocar de Plano e cancelar pela tela (ticket 07); E2E de assinar contra o falso (ticket 07).
