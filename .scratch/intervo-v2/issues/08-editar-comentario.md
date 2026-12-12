# 08: Editar comentário

**What to build:** O autor de um comentário corrige o texto, e todos veem a marca "editado". A visibilidade e os anexos não mudam, nenhum histórico de versões é guardado e a edição não gera notificação nem e-mail.

Especificação: `.scratch/intervo-v2/spec.md` (história 13; "Comentário editado").

**Blocked by:** nenhum

**Status:** done

- [x] Coluna `editado_em` em comentários
- [x] Só o autor edita; outra pessoa, mesmo Administrador, é recusada
- [x] Texto vazio é recusado
- [x] A marca "editado" aparece no Chamado e no link de acompanhamento do Solicitante externo
- [x] Nenhuma notificação nem e-mail é gerado pela edição

## Notas da implementação

- Coluna `editado_em` em `comentarios` (migração `0021`). `editarComentario` em `src/casos-de-uso/comentarios.ts` exige acesso ao Chamado e que o ator seja o autor.
- `listarComentarios` devolve `editadoEm` e `doAtor`; a página do Chamado mostra "Editar" só nos comentários da própria pessoa. O link de acompanhamento mostra "(editado)".
- O Solicitante externo não edita pelo link de acompanhamento: o ticket não pedia, e ele não tem sessão.
