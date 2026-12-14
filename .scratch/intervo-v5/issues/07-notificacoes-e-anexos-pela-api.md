# 07: Notificações e anexos pela API

**What to build:** Listar e marcar notificações, enviar anexos por `multipart/form-data` nas rotas que aceitam anexo na tela e baixar anexos. Fecha com um percurso de ponta a ponta do ciclo completo feito só pela API.

Especificação: `.scratch/intervo-v5/spec.md` (histórias 12 e 13; "Anexos"; "Testing Decisions").

**Blocked by:** 02, 03, 04, 05

**Status:** done

- [x] `GET /notificacoes`, `POST /notificacoes/:id/lida` e `/nao-lida`, `POST /notificacoes/lidas`
- [x] `multipart/form-data` em abrir Chamado, comentar e criar Item, com os limites da tela
- [x] `GET /anexos/:id` com o controle de acesso da tela
- [x] Percurso e2e: abrir, aceitar, criar Item, pôr na Sprint, iniciar, concluir e homologar, só pela API
- [x] `docs/api.md`

## Notas da implementação

- Multipart leva o mesmo JSON das rotas na parte `dados` e os arquivos nas partes `anexos`, para os campos manterem os tipos (booleano, número) sem regra nova de conversão. `corpoComAnexos`, em `src/servidor/api.ts`, lê os dois formatos.
- O corpo multipart vai inteiro para a memória, por isso a rota exige `Content-Length` e recusa acima de 5 arquivos no tamanho máximo mais 1 MB, antes de ler.
- Criar Item não recebe arquivo na tela (leva anexos do Chamado por `anexoIds`), então multipart ficou em abrir Chamado e comentar.
- `responderDaApi` passa adiante uma `Response` pronta, para o download de anexo. `resposta-de-anexo.ts` perdeu o `import "server-only"`, que impedia o teste de importá-lo e não protegia nada: a função só monta cabeçalhos.
- `GET /chamados/:id` passou a trazer os `anexos` da abertura; sem isso, não havia como achar o id para baixar.
- O rótulo do token em Minha conta mudou para "Permitir escrita: tudo que o seu papel faz na tela".
- Percurso de ponta a ponta em `e2e/api.spec.ts`, contra o servidor real: o Administrador cria o Projeto e vincula a Nina, a Nina abre o Chamado com anexo em multipart, o Administrador aceita, cria o Item, põe na Sprint, inicia e conclui, e a Nina homologa e baixa o anexo.
