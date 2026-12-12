# 11: API com tokens

**What to build:** Cada usuário cria e revoga tokens pessoais em Minha conta. As rotas em `/api/v1` listam e mostram Chamados, abrem Chamado, comentam e listam Itens, com os acessos de quem criou o token.

Especificação: `.scratch/intervo-v3/spec.md` (histórias 16 e 17; "API com tokens").

**Blocked by:** nenhum

**Status:** done

- [x] Tokens com prefixo `intervo_`, guardados como hash e mostrados uma única vez
- [x] Escopo escolhido na criação: leitura ou leitura e escrita
- [x] Criar, listar (sem o segredo) e revogar em Minha conta; revogação imediata
- [x] Rotas reaproveitam os casos de uso com o `ator` do token
- [x] Limite de requisições por token via `reservarTentativas`
- [x] Testes de rota: token válido, revogado, sem acesso ao Projeto e acima do limite
- [x] Documentação curta das rotas
- [x] Atualizar `GLOSSARY.md` com Token de API

## Notas da implementação

- A tabela `tokens_de_api` (migração `0036`) guarda o SHA-256 do token, o nome, o escopo (`escrita`) e o último uso. Revogar apaga a linha, então a próxima requisição já recebe 401. Pessoa desativada também perde os tokens na hora.
- Os casos de uso dos tokens ficam em `src/casos-de-uso/tokens-de-api.ts`. `src/servidor/api.ts` (`responderDaApi`) cuida do Bearer, do escopo (403), do limite por token via `reservarTentativas` (429, 120 por minuto, `LIMITE_API_POR_TOKEN`) e da tradução de erros: AcessoNegado e NaoEncontrado viram o mesmo 404, e ErroDeNegocio vira 422.
- Os handlers ficam em `src/servidor/rotas-da-api.ts`, com o contexto injetado, e os `route.ts` de `src/app/api/v1` só os ligam. Assim os testes de rota (`rotas-da-api.test.ts`) rodam contra o banco de teste.
- Rotas: projetos, Chamados do Projeto (GET e POST), Chamado, comentários (POST) e Itens do Projeto. A rota de projetos não estava no ticket; entrou para o sistema descobrir os ids.
- A API não aceita anexos. A verificação em duas etapas protege a criação do token, que passa pela sessão; o token em si não pede código.
- Documentação em `docs/api.md`, com link no README.
