# 05: Sprints e Quadro pela API

**What to build:** O ciclo das Sprints, mover Itens entre Backlog e Sprint, o Quadro com mudança de status, o Progresso da sprint e as métricas.

Especificação: `.scratch/intervo-v5/spec.md` (histórias 7, 8 e 11).

**Blocked by:** 01

**Status:** done

- [x] `GET/POST /projetos/:id/sprints`, `PATCH /sprints/:id` (nome e datas)
- [x] `POST /sprints/:id/iniciar`, `/encerrar`, `/cancelar`
- [x] `POST /itens/:id/sprint` (`{sprintId}` ou `null` para o Backlog)
- [x] `GET /projetos/:id/quadro`, `POST /itens/:id/status`
- [x] `GET /projetos/:id/progresso`, `GET /projetos/:id/metricas`
- [x] Testes de rota e de papel
- [x] `docs/api.md`

## Notas da implementação

- `PATCH /sprints/:id` chama `renomearSprint` e `editarDatasDaSprint`, os dois casos de uso da tela. Início e fim vão juntos, porque não há caso de uso que leia a Sprint sozinha para completar a data que falta.
- `POST /itens/:id/sprint` exige `sprintId` presente: `null` devolve ao Backlog, e corpo sem o campo dá 422, para um cliente distraído não tirar o Item da Sprint.
- `POST /itens/:id/status` devolve `{bloqueadoPor}`, o aviso que a tela mostra ao mover um Item bloqueado.
- A configuração de Sprints do Projeto (duração e dia de início) fica com as Configurações, no ticket 06.
- Testes em `src/servidor/api-sprints.test.ts`, incluindo o Chamado indo para Em homologação quando o Item é concluído pela API.
