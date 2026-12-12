# 09: Busca global

**What to build:** Uma caixa de busca no layout autenticado procura Chamados em todos os Projetos acessíveis. "#123" leva direto ao Chamado quando o resultado é único; texto livre busca no título e na descrição e agrupa os resultados por Projeto.

Especificação: `.scratch/intervo-v2/spec.md` (história 14; "Busca global").

**Blocked by:** nenhum

**Status:** todo

- [ ] Caso de uso de busca que respeita o acesso: o Usuário de negócio vê só os Projetos vinculados
- [ ] "#N" com um único resultado redireciona; com vários, lista um por Projeto
- [ ] Texto livre com `ILIKE` em título e descrição, limitado a 50 resultados
- [ ] Projetos arquivados ficam fora por padrão
- [ ] Atalho de teclado `/` foca a busca, sem conflitar com campos de texto
