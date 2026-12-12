# 06: Dependência entre Itens

**What to build:** Um Item pode ser marcado como bloqueado por outros Itens do mesmo Projeto. O selo "bloqueado por I-12" aparece no Item, no Backlog e no Quadro até o bloqueador ser concluído.

Especificação: `.scratch/intervo-v3/spec.md` (história 11; "Dependência entre Itens").

**Blocked by:** nenhum

**Status:** done

- [x] Tabela `bloqueios (item, bloqueadoPor)` restrita ao mesmo Projeto
- [x] O caso de uso recusa ciclos
- [x] Selo some quando o bloqueador é Concluído ou cancelado
- [x] Mover Item bloqueado para Em andamento é permitido, com aviso
- [x] Testes: ciclo direto e indireto recusados; selo segue o status do bloqueador
- [x] Atualizar `GLOSSARY.md` com Bloqueio

## Notas da implementação

- Tabela `bloqueios (item_id, bloqueado_por_id)`; casos de uso em `src/casos-de-uso/bloqueios.ts`. O bloqueador é informado pelo número (I-12), sempre do mesmo Projeto.
- A verificação de ciclo percorre os bloqueios do Projeto com a linha do Projeto travada, para dois pedidos simultâneos não fecharem um ciclo juntos.
- Bloqueador já Concluído ou cancelado é recusado ao adicionar. Depois, quando ele termina, o bloqueio continua listado na página do Item, mas o selo some.
- `mudarStatusDoItem` devolve os bloqueadores pendentes; a ação do Quadro transforma isso em aviso. Ao arrastar, o aviso aparece na coluna; pelos botões, o selo do cartão é o aviso.
