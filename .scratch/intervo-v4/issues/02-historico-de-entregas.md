# 02: Histórico de entregas

**What to build:** A seção "Webhooks de saída" das Configurações mostra, por URL, as últimas 20 Entregas com situação, tentativas, código HTTP e erro, e permite reenviar uma Entrega que falhou.

Especificação: `.scratch/intervo-v4/spec.md` (história 5; "Histórico de entregas").

**Blocked by:** 01

**Status:** done

- [x] Lista das últimas 20 Entregas por URL: evento, Chamado, situação (Pendente, Entregue, Falhou), tentativas, último código HTTP e último erro
- [x] "Reenviar" devolve uma Entrega que Falhou à fila com tentativas zeradas
- [x] Layout denso, no mesmo estilo das outras seções das Configurações
- [x] Testes: Reenviar e escopo por papel; percurso de ponta a ponta de cadastrar URL e ver a Entrega

## Notas da implementação

- `listarWebhooksDeSaida` passou a trazer as últimas 20 Entregas de cada URL, com o número do Chamado. Uma consulta por URL: um Projeto tem poucas.
- `reenviarEntrega` só aceita Entrega que Falhou e volta com `situacao = 'falhou'` na condição do UPDATE, para dois cliques seguidos não reenviarem duas vezes. A Entrega volta como Pendente, com tentativas zeradas, e sai no próximo `pnpm webhooks`.
- A seção ocupa as duas colunas das Configurações para a tabela caber; o formulário de cadastro continua estreito.
- O percurso de ponta a ponta usa o Projeto do negócio: a Nina abre um Chamado e a Entrega aparece como Pendente, porque o comando não roda no e2e.
