# 02: Chamados pela API

**What to build:** Tudo que a tela faz com um Chamado: editar, cancelar, homologar (aceitar e reprovar), listar e editar comentários, ver Linha do tempo e Registro de alterações, buscar.

Especificação: `.scratch/intervo-v5/spec.md` (histórias 3 e 5).

**Blocked by:** 01

**Status:** todo

- [ ] `PATCH /chamados/:id` (`editarChamado`)
- [ ] `POST /chamados/:id/cancelar` (`cancelarChamado`)
- [ ] `POST /chamados/:id/homologacao/aceitar` e `/reprovar`
- [ ] `GET /chamados/:id/comentarios`, `PATCH /comentarios/:id`, `GET /projetos/:id/pessoas-mencionaveis`
- [ ] `GET /chamados/:id` passa a trazer a Linha do tempo; `GET /chamados/:id/alteracoes` (só Time)
- [ ] `GET /busca?q=` (Chamados e, para o Time, Itens)
- [ ] Testes de rota e de papel
- [ ] `docs/api.md`
