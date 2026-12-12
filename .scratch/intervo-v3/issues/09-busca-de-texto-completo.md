# 09: Busca de texto completo

**What to build:** A busca global passa a usar `tsvector` com `portuguese` e `unaccent`, índice GIN e ordenação por `ts_rank`. Acha palavras flexionadas e sem acento, com os mais relevantes primeiro.

Especificação: `.scratch/intervo-v3/spec.md` (história 14; "Busca de texto completo").

**Blocked by:** nenhum

**Status:** done

- [x] Coluna `tsvector` gerada em `chamados` e `itens`, com índice GIN, em migração
- [x] Ordenação por `ts_rank`
- [x] "#123" e "I-42" continuam indo direto ao registro
- [x] Regras de acesso de `buscarChamados` mantidas: o negócio não vê Comentário interno nem Item
- [x] Testes: flexão ("impressoras" acha "impressora"), acento, ordem por relevância e acesso

## Notas da implementação

- A migração `0035` cria a extensão `unaccent` e a configuração de texto `portugues_sem_acento`, cópia da `portuguese` com `unaccent` antes do radical. Com a configuração fixa, `to_tsvector` é imutável e serve numa coluna gerada.
- A coluna `busca` em `chamados` e `itens` dá peso A ao título e B à descrição, com índice GIN. A consulta usa `websearch_to_tsquery` (aceita aspas, `or` e `-palavra`) e ordena por `ts_rank`; no empate, pelo nome do Projeto.
- O radical do `portuguese` do Postgres junta "impressoras" e "impressora", mas não "impressões" e "impressão": é limitação do dicionário.
- A busca global ganhou Itens, só para o Time, com a mesma regra. "I-42" procura só pelo número e, com um único resultado, leva direto ao Item, como "#123" faz com o Chamado. O negócio continua vendo só Chamados, buscados no título e na descrição.
- Pedaço de palavra deixou de achar ("impress" não acha "impressora"), porque a busca agora é por palavra. A lista de Chamados do Projeto continua com o filtro por trecho (`ILIKE`).
- O README avisa que o banco precisa da extensão `unaccent`.
