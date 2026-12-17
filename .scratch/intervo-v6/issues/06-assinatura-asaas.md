# 06: Assinatura pelo Asaas

**What to build:** Interface `CobrancaAsaas` com cliente HTTP real e falso. Tela da Assinatura: escolher Plano, ir para o pagamento no Asaas, ver situação e faturas. Webhook `/webhooks/asaas` com eventos idempotentes. Situações `ativa`, `inadimplente` e `suspensa` aplicadas no acesso.

Especificação: `.scratch/intervo-v6/spec.md` (histórias 8, 9 e 11; "Planos e Assinatura"). Referência: eventos e casos de borda do Radar.

**Blocked by:** 04, 05

**Status:** ready-for-agent

- [ ] Cliente e assinatura criados no Asaas; link de pagamento aberto no Asaas
- [ ] Webhook autenticado por token em tempo constante; evento gravado antes de agir; repetição ignorada
- [ ] Pagamento confirmado ou recebido, vencido, estornado, chargeback, assinatura removida
- [ ] Suspensa: só o Administrador entra, na tela da Assinatura; formulário público recusa Chamado novo
- [ ] E-mail de fatura vencida
- [ ] Testes com os payloads de exemplo do Asaas, incluindo ordem trocada
- [ ] `GLOSSARY.md`: Assinatura
