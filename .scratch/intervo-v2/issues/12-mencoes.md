# 12: Menções em comentários

**What to build:** `@username` em um comentário notifica a pessoa citada, se ela pode ver aquele comentário. A interface sugere usernames das pessoas vinculadas ao Projeto enquanto se digita e avisa quando a menção não vai notificar ninguém.

Especificação: `.scratch/intervo-v2/spec.md` (história 17; "Menções").

**Blocked by:** nenhum

**Status:** todo

- [ ] Novo valor `mencao` em `tipo_de_notificacao`
- [ ] Só notifica quem está vinculado ao Projeto (ou é Administrador), está ativo e pode ver o comentário
- [ ] Usuário de negócio citado em Comentário interno não é notificado
- [ ] O autor não é notificado por se citar; a mesma pessoa citada duas vezes recebe uma notificação
- [ ] A menção aparece destacada no texto exibido
- [ ] Autocompletar acessível por teclado
- [ ] Atualizar `GLOSSARY.md` com Menção
