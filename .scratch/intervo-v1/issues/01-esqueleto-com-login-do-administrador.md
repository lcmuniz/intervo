# 01: Esqueleto com login do Administrador

**What to build:** A aplicação sobe com banco de dados, e o Administrador inicial entra com e-mail e senha e chega a uma página inicial autenticada. É a primeira fatia que atravessa todas as camadas: interface, caso de uso, banco e teste. Estabelece a camada de casos de uso como costura de teste e fecha as três escolhas de biblioteca deixadas em aberto na especificação (acesso ao banco, autenticação e testes de ponta a ponta).

Especificação: `.scratch/intervo-v1/spec.md`. Vocabulário: `GLOSSARY.md`.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Aplicação Next.js em TypeScript com PostgreSQL sobe localmente com um único comando documentado
- [ ] Um Administrador inicial é criado a partir de configuração, sem cadastro aberto
- [ ] O Administrador entra com e-mail e senha e sai da sessão
- [ ] Credenciais erradas são recusadas com mensagem em português, sem revelar se o e-mail existe
- [ ] Páginas autenticadas redirecionam para o login quando não há sessão
- [ ] A regra de negócio fica em uma camada de casos de uso que não depende do Next.js; todo caso de uso recebe o usuário que age
- [ ] Existe ao menos um teste da camada de casos de uso rodando contra um PostgreSQL real de teste, com isolamento entre testes
- [ ] As escolhas de biblioteca de banco, de autenticação e de testes de ponta a ponta estão registradas, com o motivo, em um ADR ou no README
- [ ] Interface em português do Brasil
