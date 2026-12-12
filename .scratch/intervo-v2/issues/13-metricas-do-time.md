# 13: Métricas do Time

**What to build:** Uma aba Métricas no Projeto, só para o Time, com a velocidade por Sprint encerrada, o burndown da Sprint ativa e o tempo de ciclo dos Chamados por tipo. O burndown depende da nova coluna `itens.concluido_em`.

Especificação: `.scratch/intervo-v2/spec.md` (história 18; "Métricas").

**Blocked by:** nenhum

**Status:** todo

- [ ] Coluna `concluido_em` em itens, preenchida ao entrar em Concluído e limpa ao sair; itens concluídos antes da migração ficam sem data
- [ ] Velocidade: soma dos pontos dos Itens concluídos de cada Sprint encerrada; Itens sem pontos contam à parte
- [ ] Burndown da Sprint ativa: pontos restantes por dia, de início a fim
- [ ] Tempo de ciclo de `abertoEm` a `homologadoEm`, em mediana e percentil 85, por tipo de Chamado
- [ ] Usuário de negócio não acessa a aba nem os dados
- [ ] Cálculos em função pura testada por tabela de casos, como a derivação de status
