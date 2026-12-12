# 11: API com tokens

**What to build:** Cada usuário cria e revoga tokens pessoais em Minha conta. As rotas em `/api/v1` listam e mostram Chamados, abrem Chamado, comentam e listam Itens, com os acessos de quem criou o token.

Especificação: `.scratch/intervo-v3/spec.md` (histórias 16 e 17; "API com tokens").

**Blocked by:** nenhum

**Status:** todo

- [ ] Tokens com prefixo `intervo_`, guardados como hash e mostrados uma única vez
- [ ] Escopo escolhido na criação: leitura ou leitura e escrita
- [ ] Criar, listar (sem o segredo) e revogar em Minha conta; revogação imediata
- [ ] Rotas reaproveitam os casos de uso com o `ator` do token
- [ ] Limite de requisições por token via `reservarTentativas`
- [ ] Testes de rota: token válido, revogado, sem acesso ao Projeto e acima do limite
- [ ] Documentação curta das rotas
- [ ] Atualizar `GLOSSARY.md` com Token de API
