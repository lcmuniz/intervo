# 02: Histórico de entregas

**What to build:** A seção "Webhooks de saída" das Configurações mostra, por URL, as últimas 20 Entregas com situação, tentativas, código HTTP e erro, e permite reenviar uma Entrega que falhou.

Especificação: `.scratch/intervo-v4/spec.md` (história 5; "Histórico de entregas").

**Blocked by:** 01

**Status:** todo

- [ ] Lista das últimas 20 Entregas por URL: evento, Chamado, situação (Pendente, Entregue, Falhou), tentativas, último código HTTP e último erro
- [ ] "Reenviar" devolve uma Entrega que Falhou à fila com tentativas zeradas
- [ ] Layout denso, no mesmo estilo das outras seções das Configurações
- [ ] Testes: Reenviar e escopo por papel; percurso de ponta a ponta de cadastrar URL e ver a Entrega
