# 03: Editar, mudar papel e reativar usuários

**What to build:** Na página de usuários, o Administrador edita nome, e-mail, username e papel e reativa um usuário desativado. O sistema nunca fica sem Administrador ativo. Trocar o e-mail encerra as sessões do usuário. Os vínculos com Projetos sobrevivem à mudança de papel.

Especificação: `.scratch/intervo-v2/spec.md` (histórias 4 e 5; "Usuários").

**Blocked by:** nenhum

**Status:** todo

- [ ] Caso de uso `editarUsuario`, só para Administrador, com as mesmas validações de e-mail e username do convite
- [ ] E-mail ou username já usado por outra pessoa é recusado com mensagem clara
- [ ] Rebaixar ou desativar o último Administrador ativo é recusado
- [ ] Trocar o e-mail encerra as sessões do usuário
- [ ] O papel "externo" não pode ser atribuído nem editado por aqui
- [ ] Caso de uso `reativarUsuario`: o usuário volta a entrar com a senha que tinha; sem senha, o Administrador usa Reenviar convite
- [ ] Os vínculos com Projetos são mantidos em qualquer mudança de papel
- [ ] Percurso de ponta a ponta: editar, rebaixar, desativar e reativar
