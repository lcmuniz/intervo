# 07: Mesclar Chamados duplicados

**What to build:** Mesclar recusa o duplicado com motivo automático e leva para o original os Itens não concluídos e os anexos. O Solicitante do duplicado passa a receber as notificações de status do original.

Especificação: `.scratch/intervo-v3/spec.md` (história 12; "Mesclar Chamados").

**Blocked by:** nenhum

**Status:** done

- [x] Estende a recusa por duplicado existente (`duplicadoDeId`)
- [x] Itens não concluídos e anexos mudam para o original na mesma transação
- [x] Eventos na Linha do tempo dos dois Chamados citando o outro
- [x] Solicitante do duplicado recebe as notificações de status do original
- [x] Testes: o que muda de lugar, o que fica, e quem é notificado
- [x] Atualizar `GLOSSARY.md` com Mesclagem

## Notas da implementação

- `mesclarChamado` (`src/casos-de-uso/mesclagem.ts`) roda dentro de `comRecalculo` com os dois Chamados travados. O duplicado precisa estar Aberto ou em andamento; o original não pode estar Recusado, Cancelado nem Recebido. Se há Itens a mover, o original também não pode estar Aberto (os Itens só existem depois da Triagem) nem Concluído.
- A recusa grava `duplicadoDeId` e a nova coluna `chamados.mescladoEm`, que distingue a mesclagem da recusa por duplicado comum. O evento novo `mesclado` fica no original; o duplicado registra a mudança de status com o motivo.
- Só os anexos da abertura mudam de lugar. Os de comentários ficam com os comentários, no duplicado.
- `notificarMudancaDeStatus` inclui os Solicitantes ativos e ainda vinculados dos duplicados mesclados, na central e por e-mail.
- Na página do Chamado: seção "Mesclar em outro Chamado" para gestores, "Mesclado em" na caixa da recusa e a lista "Duplicados mesclados" no original. Teste de ponta a ponta em `e2e/mesclagem.spec.ts`.
