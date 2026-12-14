# 06: Projetos, usuários e Configurações pela API

**What to build:** O que o Administrador e o Gerente fazem na gestão: Projetos, vínculos, usuários, Configurações do Projeto e Painel do gestor.

Especificação: `.scratch/intervo-v5/spec.md` (histórias 9, 10 e 11).

**Blocked by:** 01

**Status:** todo

- [ ] `POST /projetos`, `PATCH /projetos/:id`, `POST /projetos/:id/arquivar` e `/desarquivar`, `GET /projetos/arquivados`
- [ ] `GET /projetos/:id/vinculaveis`, `POST /projetos/:id/vinculos`, `DELETE /projetos/:id/vinculos/:usuarioId`
- [ ] `GET/POST /usuarios`, `PATCH /usuarios/:id`, `POST /usuarios/:id/desativar` e `/reativar`
- [ ] `GET/PUT /projetos/:id/configuracoes/sprints`, `/limites-de-parado`, `/metas`
- [ ] `GET /projetos/:id/automacoes`, `PUT /projetos/:id/automacoes/:regra`
- [ ] `GET/POST /projetos/:id/webhooks`, `POST /webhooks/:id/segredo`, `DELETE /webhooks/:id`, `POST /entregas/:id/reenviar`
- [ ] `GET /painel`
- [ ] Testes de rota e de papel
- [ ] `docs/api.md`
