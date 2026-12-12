# 05: Épicos

**What to build:** O Time agrupa Itens em Épicos numerados por Projeto (E-3) e vê o progresso de cada um. O negócio vê os Épicos ligados aos seus Chamados.

Especificação: `.scratch/intervo-v3/spec.md` (histórias 9 e 10; "Épicos").

**Blocked by:** nenhum

**Status:** done

- [x] Tabela de Épicos por Projeto com número, título, descrição e situação
- [x] Um Item pertence a no máximo um Épico; o vínculo entra no Registro de alterações quando ele existir
- [x] Progresso por pontos concluídos sobre o total, ou por Itens quando não há pontos
- [x] Filtro e agrupamento por Épico no Backlog; página do Épico com seus Itens
- [x] Testes: progresso com e sem pontos; Item cancelado fora da conta
- [x] Atualizar `GLOSSARY.md` com Épico

## Notas da implementação

- Tabela `epicos` (número por Projeto, `encerrado_em`) e `itens.epico_id`. Casos de uso em `src/casos-de-uso/epicos.ts`; o vínculo passa por `validarItem` e entra no Registro de alterações como "Épico".
- Qualquer pessoa do Time cria, edita, encerra e reabre Épicos. Encerrado não recebe Itens novos; o Item que já está nele pode continuar.
- O Backlog filtra por Épico (`?epico=`) e mostra o Épico de cada Item. Com filtro, os botões de reordenar somem, porque os vizinhos estão escondidos. O agrupamento é a página do Épico, que lista os Itens dele em qualquer Sprint.
- O negócio vê no Chamado só código, título, situação e progresso dos Épicos dos seus Itens; não abre a página do Épico.
- Nova aba "Épicos" no Projeto. As abas ficaram mais estreitas para caber numa linha com as dez seções.
