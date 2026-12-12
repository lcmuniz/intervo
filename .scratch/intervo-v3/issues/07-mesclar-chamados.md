# 07: Mesclar Chamados duplicados

**What to build:** Mesclar recusa o duplicado com motivo automático e leva para o original os Itens não concluídos e os anexos. O Solicitante do duplicado passa a receber as notificações de status do original.

Especificação: `.scratch/intervo-v3/spec.md` (história 12; "Mesclar Chamados").

**Blocked by:** nenhum

**Status:** needs-info

- [ ] Estende a recusa por duplicado existente (`duplicadoDeId`)
- [ ] Itens não concluídos e anexos mudam para o original na mesma transação
- [ ] Eventos na Linha do tempo dos dois Chamados citando o outro
- [ ] Solicitante do duplicado recebe as notificações de status do original
- [ ] Testes: o que muda de lugar, o que fica, e quem é notificado
- [ ] Atualizar `GLOSSARY.md` com Mesclagem
