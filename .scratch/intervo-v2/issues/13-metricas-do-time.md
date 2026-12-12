# 13: Métricas do Time

**What to build:** Uma aba Métricas no Projeto, só para o Time, com a velocidade por Sprint encerrada, o burndown da Sprint ativa e o tempo de ciclo dos Chamados por tipo. O burndown depende da nova coluna `itens.concluido_em`.

Especificação: `.scratch/intervo-v2/spec.md` (história 18; "Métricas").

**Blocked by:** nenhum

**Status:** done

- [x] Coluna `concluido_em` em itens, preenchida ao entrar em Concluído e limpa ao sair; itens concluídos antes da migração ficam sem data
- [x] Velocidade: soma dos pontos dos Itens concluídos de cada Sprint encerrada; Itens sem pontos contam à parte
- [x] Burndown da Sprint ativa: pontos restantes por dia, de início a fim
- [x] Tempo de ciclo de `abertoEm` a `homologadoEm`, em mediana e percentil 85, por tipo de Chamado
- [x] Usuário de negócio não acessa a aba nem os dados
- [x] Cálculos em função pura testada por tabela de casos, como a derivação de status

## Notas da implementação

- Coluna `itens.concluido_em` (migração `0024`). O Quadro a preenche ao mover para Concluído (mantendo a data se o Item já estava Concluído) e a limpa ao sair; a Reabertura também a limpa.
- `src/casos-de-uso/metricas.ts`: funções puras `velocidade`, `burndown`, `percentil` (interpolação linear, como PERCENTIL.INC) e `tempoDeCiclo`, testadas por tabela, e `obterMetricas`, que exige o Time no Projeto.
- O burndown conta o dia da conclusão no fuso de São Paulo, porque as Sprints são dias de calendário da organização.
- Página `/projetos/[id]/metricas` com aba só para o Time. Gráficos de uma série só, na cor do sistema, sem legenda; o burndown tem rótulos diretos, título ao passar o mouse em cada ponto e uma tabela de apoio.
- A nota média da avaliação entra com o ticket 17.
