# 04: Itens, Backlog, Bloqueios e Épicos pela API

**What to build:** Criar, ver, editar e cancelar Itens, ordenar o Backlog, adicionar e remover Bloqueios, e gerenciar Épicos.

Especificação: `.scratch/intervo-v5/spec.md` (história 6).

**Blocked by:** 01

**Status:** todo

- [ ] `POST /projetos/:id/itens`, `GET /itens/:id`, `PATCH /itens/:id`, `POST /itens/:id/cancelar`
- [ ] `GET /projetos/:id/backlog`, `POST /itens/:id/ordem`
- [ ] `POST /itens/:id/bloqueios`, `DELETE /itens/:id/bloqueios/:bloqueadorId`
- [ ] `GET/POST /projetos/:id/epicos`, `GET/PATCH /epicos/:id`, `POST /epicos/:id/encerrar`
- [ ] `GET /projetos/:id/responsaveis`, `GET /itens/:id/alteracoes`
- [ ] Testes de rota e de papel
- [ ] `docs/api.md`
