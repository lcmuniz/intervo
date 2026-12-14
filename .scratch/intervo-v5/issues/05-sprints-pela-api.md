# 05: Sprints e Quadro pela API

**What to build:** O ciclo das Sprints, mover Itens entre Backlog e Sprint, o Quadro com mudança de status, o Progresso da sprint e as métricas.

Especificação: `.scratch/intervo-v5/spec.md` (histórias 7, 8 e 11).

**Blocked by:** 01

**Status:** todo

- [ ] `GET/POST /projetos/:id/sprints`, `PATCH /sprints/:id` (nome e datas)
- [ ] `POST /sprints/:id/iniciar`, `/encerrar`, `/cancelar`
- [ ] `POST /itens/:id/sprint` (`{sprintId}` ou `null` para o Backlog)
- [ ] `GET /projetos/:id/quadro`, `POST /itens/:id/status`
- [ ] `GET /projetos/:id/progresso`, `GET /projetos/:id/metricas`
- [ ] Testes de rota e de papel
- [ ] `docs/api.md`
