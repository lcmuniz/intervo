# 12: Menções em comentários

**What to build:** `@username` em um comentário notifica a pessoa citada, se ela pode ver aquele comentário. A interface sugere usernames das pessoas vinculadas ao Projeto enquanto se digita e avisa quando a menção não vai notificar ninguém.

Especificação: `.scratch/intervo-v2/spec.md` (história 17; "Menções").

**Blocked by:** nenhum

**Status:** done

- [x] Novo valor `mencao` em `tipo_de_notificacao`
- [x] Só notifica quem está vinculado ao Projeto (ou é Administrador), está ativo e pode ver o comentário
- [x] Usuário de negócio citado em Comentário interno não é notificado
- [x] O autor não é notificado por se citar; a mesma pessoa citada duas vezes recebe uma notificação
- [x] A menção aparece destacada no texto exibido
- [x] Autocompletar acessível por teclado
- [x] Atualizar `GLOSSARY.md` com Menção

## Notas da implementação

- `src/casos-de-uso/mencoes.ts` (sem dependências) extrai e divide as menções. O "@" colado a uma palavra não conta, para que e-mails não virem menção; ponto ou hífen no fim é pontuação.
- `notificarMencoes` em `notificacoes.ts` grava o novo tipo `mencao` (migração `0023`) para quem está ativo, é Administrador ou vinculado ao Projeto e pode ver o comentário. Quem recebe a menção não recebe também o aviso comum do comentário; o e-mail ao Solicitante externo não muda.
- `listarPessoasMencionaveis` dá as sugestões: pessoas ativas vinculadas e Administradores, menos o próprio ator e os Solicitantes externos.
- `CampoDeComentario` (client) é um combobox: setas escolhem, Enter ou Tab confirmam, Esc fecha. Avisa quando o username não é de ninguém do Projeto e quando um Usuário de negócio é citado com "Comentário interno" marcado.
- `TextoComMencoes` destaca as menções no Chamado e no link de acompanhamento.
- Editar um comentário não notifica menções novas, como definido no ticket 08.
