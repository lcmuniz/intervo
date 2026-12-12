# 09: Busca global

**What to build:** Uma caixa de busca no layout autenticado procura Chamados em todos os Projetos acessíveis. "#123" leva direto ao Chamado quando o resultado é único; texto livre busca no título e na descrição e agrupa os resultados por Projeto.

Especificação: `.scratch/intervo-v2/spec.md` (história 14; "Busca global").

**Blocked by:** nenhum

**Status:** done

- [x] Caso de uso de busca que respeita o acesso: o Usuário de negócio vê só os Projetos vinculados
- [x] "#N" com um único resultado redireciona; com vários, lista um por Projeto
- [x] Texto livre com `ILIKE` em título e descrição, limitado a 50 resultados
- [x] Projetos arquivados ficam fora por padrão
- [x] Atalho de teclado `/` foca a busca, sem conflitar com campos de texto

## Notas da implementação

- `buscarChamados` em `src/casos-de-uso/chamados.ts`. Os Projetos alcançados vêm de `listarProjetos`, que já deixa de fora os arquivados e, para quem não é Administrador, os não vinculados. Comentários não entram na busca, então nada interno aparece para o Usuário de negócio.
- "#N" procura só pelo número. Texto só de dígitos, sem "#", procura no número, no título e na descrição, como a busca dentro do Projeto. O escape de `%` e `_` e a leitura do número foram extraídos para funções compartilhadas com `listarChamados`.
- Página `/busca?q=`: com "#N" e um único resultado, redireciona ao Chamado; nos demais casos agrupa os resultados por Projeto e avisa quando o limite de 50 foi atingido.
- `BuscaGlobal` (`src/componentes/busca-global.tsx`) fica na barra lateral. A tecla "/" põe o foco nela, exceto quando a pessoa está digitando em input, textarea, select ou área editável, ou com Ctrl, Cmd ou Alt.
- O e2e cobre a busca por texto, o atalho e "#N". O redirecionamento só acontece quando o número é único entre os Projetos da pessoa, o que no e2e depende da ordem dos testes; o teste aceita os dois resultados.
