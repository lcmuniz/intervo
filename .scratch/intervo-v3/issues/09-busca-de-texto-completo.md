# 09: Busca de texto completo

**What to build:** A busca global passa a usar `tsvector` com `portuguese` e `unaccent`, índice GIN e ordenação por `ts_rank`. Acha palavras flexionadas e sem acento, com os mais relevantes primeiro.

Especificação: `.scratch/intervo-v3/spec.md` (história 14; "Busca de texto completo").

**Blocked by:** nenhum

**Status:** todo

- [ ] Coluna `tsvector` gerada em `chamados` e `itens`, com índice GIN, em migração
- [ ] Ordenação por `ts_rank`
- [ ] "#123" e "I-42" continuam indo direto ao registro
- [ ] Regras de acesso de `buscarChamados` mantidas: o negócio não vê Comentário interno nem Item
- [ ] Testes: flexão ("impressoras" acha "impressora"), acento, ordem por relevância e acesso
