# 17: Avaliação na Homologação

**What to build:** Ao aceitar a Homologação, o Usuário de negócio pode dar uma nota de 1 a 5 e um comentário, ambos opcionais. A avaliação fica no Chamado, aparece na Linha do tempo e, se a fatia 13 existir, entra nas Métricas como nota média.

Especificação: `.scratch/intervo-v2/spec.md` (história 22; "Avaliação na Homologação").

**Blocked by:** nenhum

**Status:** done

- [x] Colunas de nota e comentário da avaliação no Chamado, limpas na Reabertura
- [x] Nota fora de 1 a 5 é recusada; aceitar sem nota continua possível
- [x] Reprovar não pede nota
- [x] A avaliação aparece na Linha do tempo junto do aceite
- [x] Atualizar `GLOSSARY.md` com Avaliação

## Notas da implementação

- Colunas `chamados.nota_da_avaliacao` e `chamados.comentario_da_avaliacao` (migração 0026). A limpeza fica em `comRecalculo`, junto de `homologadoEm`, então vale para a Reabertura e para qualquer saída de Concluído.
- `aceitarHomologacao` recebe `{ nota, comentario }` opcionais; a nota precisa ser inteira de 1 a 5. O texto "Avaliação: N de 5. comentário" vai como detalhe do evento de status, e é assim que aparece na Linha do tempo.
- O formulário "Aceitar a entrega" ganhou rádios de 1 a 5 e um comentário, ambos opcionais. Reprovar continua igual.
- Métricas mostra a "Nota média da homologação" (`notaMedia`), ignorando aceites sem nota.
