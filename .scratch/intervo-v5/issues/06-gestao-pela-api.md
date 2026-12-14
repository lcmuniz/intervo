# 06: Projetos, usuários e Configurações pela API

**What to build:** O que o Administrador e o Gerente fazem na gestão: Projetos, vínculos, usuários, Configurações do Projeto e Painel do gestor.

Especificação: `.scratch/intervo-v5/spec.md` (histórias 9, 10 e 11).

**Blocked by:** 01

**Status:** done

- [x] `POST /projetos`, `PATCH /projetos/:id`, `POST /projetos/:id/arquivar` e `/desarquivar`, `GET /projetos/arquivados`
- [x] `GET /projetos/:id/vinculaveis`, `POST /projetos/:id/vinculos`, `DELETE /projetos/:id/vinculos/:usuarioId`
- [x] `GET/POST /usuarios`, `PATCH /usuarios/:id`, `POST /usuarios/:id/desativar` e `/reativar`
- [x] `GET/PUT /projetos/:id/configuracoes/sprints`, `/limites-de-parado`, `/metas`
- [x] `GET /projetos/:id/automacoes`, `PUT /projetos/:id/automacoes/:regra`
- [x] `GET/POST /projetos/:id/webhooks`, `POST /webhooks/:id/segredo`, `DELETE /webhooks/:id`, `POST /entregas/:id/reenviar`
- [x] `GET /painel`
- [x] Testes de rota e de papel
- [x] `docs/api.md`

## Notas da implementação

- Acrescentei `GET /projetos/:id`, que devolve o Projeto com limites, metas e vinculados; o PATCH de Projeto usa essa leitura para completar o campo ausente.
- `convidarUsuario` passou a devolver `{id}`, para `POST /usuarios` responder 201 com o id.
- O PATCH de usuário completa os campos ausentes a partir de `listarUsuarios`, o único caso de uso que lê o cadastro de outra pessoa.
- A redefinição das duas etapas de outra pessoa (que a tela do Administrador tem) ficou fora, junto com as demais credenciais.
- Os GET de limites e metas leem de `obterProjeto`, e por isso valem para quem alcança o Projeto; a escrita continua só dos gestores.
- O ajudante `acao(caminho, casoDeUso)` cobre as ações sem corpo e substituiu as entradas repetidas dos tickets anteriores.
- `GET /projetos/:id/webhooks` devolve os segredos, como a tela mostra aos gestores, mesmo com token só de leitura.
- Testes em `src/servidor/api-gestao.test.ts`.
