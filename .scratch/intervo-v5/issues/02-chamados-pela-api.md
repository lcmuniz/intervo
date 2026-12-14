# 02: Chamados pela API

**What to build:** Tudo que a tela faz com um Chamado: editar, cancelar, homologar (aceitar e reprovar), listar e editar comentários, ver Linha do tempo e Registro de alterações, buscar.

Especificação: `.scratch/intervo-v5/spec.md` (histórias 3 e 5).

**Blocked by:** 01

**Status:** done

- [x] `PATCH /chamados/:id` (`editarChamado`)
- [x] `POST /chamados/:id/cancelar` (`cancelarChamado`)
- [x] `POST /chamados/:id/homologacao/aceitar` e `/reprovar`
- [x] `GET /chamados/:id/comentarios`, `PATCH /comentarios/:id`, `GET /projetos/:id/pessoas-mencionaveis`
- [x] `GET /chamados/:id` passa a trazer a Linha do tempo; `GET /chamados/:id/alteracoes` (só Time)
- [x] `GET /busca?q=` (Chamados e, para o Time, Itens)
- [x] Testes de rota e de papel
- [x] `docs/api.md`

## Notas da implementação

- `PATCH /chamados/:id` lê o Chamado atual e completa os campos ausentes, porque `editarChamado` recebe o conteúdo inteiro. Campo presente com tipo errado vira texto vazio, e o caso de uso recusa com 422.
- Nota da homologação que não é número vira `NaN`, para o caso de uso recusar com a mensagem de sempre.
- Bug antigo: `comentar` não devolvia o id, e `POST /chamados/:id/comentarios` respondia `{}` em vez de `{id}`. Agora devolve.
- `POST /chamados/:id/comentarios` passou a aceitar `paraOSolicitante`, como a tela.
- Testes novos em `src/servidor/api-chamados.test.ts`, com o ajudante `testes/api.ts` (`clienteDaApi`), que os próximos tickets reaproveitam.
- `docs/api.md` agora agrupa as rotas por assunto.
