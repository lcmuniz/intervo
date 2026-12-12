# 01: Webhooks de saída

**What to build:** O Gerente cadastra URLs nas Configurações do Projeto, escolhendo os eventos "Chamado aberto" e "Status do chamado". Cada evento vira uma Entrega assinada com HMAC, enviada pelo comando `pnpm webhooks` com novas tentativas por cerca de 21 horas.

Especificação: `.scratch/intervo-v4/spec.md` (histórias 1 a 4 e 6; "Webhooks de saída").

**Blocked by:** nenhum

**Status:** done

- [x] Tabelas `webhooks_de_saida` e `entregas_de_webhook_de_saida`, com migração
- [x] Cadastro, regenerar segredo e apagar, só para Administrador e Gerente do Projeto
- [x] URL só `https`, sem loopback, rede privada ou link local, conferido no cadastro e na entrega (`WEBHOOKS_PERMITIR_REDE_LOCAL` libera em desenvolvimento)
- [x] Entregas criadas na mesma transação da abertura do Chamado (tela, API, Importação, Repasse) e de `registrarMudancaDeStatus`
- [x] Corpo JSON e cabeçalhos `X-Intervo-Evento`, `X-Intervo-Entrega` e `X-Intervo-Assinatura`
- [x] Comando `pnpm webhooks` com `FOR UPDATE SKIP LOCKED`, tempo limite de 10 s e novas tentativas em 1 min, 5 min, 30 min, 2 h, 6 h e 12 h; limpeza de entregas com mais de 30 dias
- [x] `fetch` e resolução de nome injetados pelo `Contexto`
- [x] Testes: assinatura, eventos gerados, novas tentativas, limite, execução simultânea, recusa de rede local
- [x] README (agendamento) e `.env.example`
- [x] Atualizar `GLOSSARY.md` com Webhook de saída e Entrega

## Notas da implementação

- O gancho único é `registrarMudancaDeStatus` (`src/casos-de-uso/linha-do-tempo.ts`): toda abertura e toda mudança de status já passam por ali, na mesma transação. Status anterior vazio vira "Chamado aberto"; o Repasse chega como "Status do chamado".
- Não há ligar/desligar: apagar a URL leva junto as Entregas, pendentes ou não (`ON DELETE CASCADE`). A spec foi ajustada.
- O segredo fica visível aos gestores em "Mostrar segredo", como o da Integração com Git, e não só na criação.
- O comando reserva um lote com `UPDATE ... WHERE id IN (SELECT ... FOR UPDATE SKIP LOCKED)`, empurrando `proximaTentativaEm` 10 minutos para frente, e envia fora da transação. Uma execução que morra no meio devolve as Entregas à fila depois desses 10 minutos.
- `ClienteDeWebhook` no `Contexto` (`enviar`, `resolver`, `permitirRedeLocal`) é opcional, porque os scripts de preparo não entregam nada. O cliente real fica em `src/servidor/webhooks.ts`, sem seguir redirecionamentos e com tempo limite de 10 s.
- No cadastro só se confere o que não precisa de rede (esquema, `localhost`, IP literal); o nome é resolvido em cada entrega. O cliente real (`src/servidor/webhooks.ts`) usa `node:http(s)` com um `lookup` que recusa a rede interna na própria consulta que a conexão usa, sem reaproveitar conexões (`agent: false`), para que um DNS que mude de resposta não escape da checagem.
- Testado também com o cliente real contra um receptor HTTP local: assinatura confere, 500 agenda nova tentativa e a seguinte é entregue.
