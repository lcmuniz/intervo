# 07: Notificações e anexos pela API

**What to build:** Listar e marcar notificações, enviar anexos por `multipart/form-data` nas rotas que aceitam anexo na tela e baixar anexos. Fecha com um percurso de ponta a ponta do ciclo completo feito só pela API.

Especificação: `.scratch/intervo-v5/spec.md` (histórias 12 e 13; "Anexos"; "Testing Decisions").

**Blocked by:** 02, 03, 04, 05

**Status:** todo

- [ ] `GET /notificacoes`, `POST /notificacoes/:id/lida` e `/nao-lida`, `POST /notificacoes/lidas`
- [ ] `multipart/form-data` em abrir Chamado, comentar e criar Item, com os limites da tela
- [ ] `GET /anexos/:id` com o controle de acesso da tela
- [ ] Percurso e2e: abrir, aceitar, criar Item, pôr na Sprint, iniciar, concluir e homologar, só pela API
- [ ] `docs/api.md`
