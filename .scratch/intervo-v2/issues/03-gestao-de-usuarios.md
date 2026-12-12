# 03: Editar, mudar papel e reativar usuários

**What to build:** Na página de usuários, o Administrador edita nome, e-mail, username e papel e reativa um usuário desativado. O sistema nunca fica sem Administrador ativo. Trocar o e-mail encerra as sessões do usuário. Os vínculos com Projetos sobrevivem à mudança de papel.

Especificação: `.scratch/intervo-v2/spec.md` (histórias 4 e 5; "Usuários").

**Blocked by:** nenhum

**Status:** done

- [x] Caso de uso `editarUsuario`, só para Administrador, com as mesmas validações de e-mail e username do convite
- [x] E-mail ou username já usado por outra pessoa é recusado com mensagem clara
- [x] Rebaixar ou desativar o último Administrador ativo é recusado
- [x] Trocar o e-mail encerra as sessões do usuário
- [x] O papel "externo" não pode ser atribuído nem editado por aqui
- [x] Caso de uso `reativarUsuario`: o usuário volta a entrar com a senha que tinha; sem senha, o Administrador usa Reenviar convite
- [x] Os vínculos com Projetos são mantidos em qualquer mudança de papel
- [x] Percurso de ponta a ponta: editar, rebaixar, desativar e reativar

Notas da implementação:

- "Administrador ativo" quer dizer ativo e com senha definida. Um Administrador com convite pendente não conta, porque pode nunca entrar.
- Trocar o e-mail também invalida os links de senha pendentes, para que um convite enviado ao endereço errado não sirva mais.
- `Campo` aceita `id` próprio, para que cada linha tenha a sua janela de edição sem ids repetidos.
