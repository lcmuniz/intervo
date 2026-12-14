# 04: Itens, Backlog, Bloqueios e Épicos pela API

**What to build:** Criar, ver, editar e cancelar Itens, ordenar o Backlog, adicionar e remover Bloqueios, e gerenciar Épicos.

Especificação: `.scratch/intervo-v5/spec.md` (história 6).

**Blocked by:** 01

**Status:** done

- [x] `POST /projetos/:id/itens`, `GET /itens/:id`, `PATCH /itens/:id`, `POST /itens/:id/cancelar`
- [x] `GET /projetos/:id/backlog`, `POST /itens/:id/ordem`
- [x] `POST /itens/:id/bloqueios`, `DELETE /itens/:id/bloqueios/:bloqueadorId`
- [x] `GET/POST /projetos/:id/epicos`, `GET/PATCH /epicos/:id`, `POST /epicos/:id/encerrar`
- [x] `GET /projetos/:id/responsaveis`, `GET /itens/:id/alteracoes`
- [x] Testes de rota e de papel
- [x] `docs/api.md`

## Notas da implementação

- `dadosDoItem` lê o corpo para criar e editar. No PATCH, o campo ausente fica como está e `null` limpa `responsavelId`, `pontos`, `chamadoId` ou `epicoId`. Um id que não é texto vira `"invalido"` e é recusado, em vez de limpar o campo sem querer; pontos que não são número viram `NaN`, também recusado.
- Acrescentei `POST /epicos/:id/reabrir`, que a tela tem e o ticket não listava.
- `POST /itens/:id/bloqueios` responde 200 com `{}`, não 201: o Bloqueio não tem id próprio. Recebe `{numero}` como número; o "I-12" em texto fica para a tela.
- Testes em `src/servidor/api-itens.test.ts`.
