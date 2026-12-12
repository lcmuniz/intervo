# 06: Dependência entre Itens

**What to build:** Um Item pode ser marcado como bloqueado por outros Itens do mesmo Projeto. O selo "bloqueado por I-12" aparece no Item, no Backlog e no Quadro até o bloqueador ser concluído.

Especificação: `.scratch/intervo-v3/spec.md` (história 11; "Dependência entre Itens").

**Blocked by:** nenhum

**Status:** todo

- [ ] Tabela `bloqueios (item, bloqueadoPor)` restrita ao mesmo Projeto
- [ ] O caso de uso recusa ciclos
- [ ] Selo some quando o bloqueador é Concluído ou cancelado
- [ ] Mover Item bloqueado para Em andamento é permitido, com aviso
- [ ] Testes: ciclo direto e indireto recusados; selo segue o status do bloqueador
- [ ] Atualizar `GLOSSARY.md` com Bloqueio
