# 02: Organizações: esquema e migração

**What to build:** Tabela `organizacoes`, `organizacao_id` em `usuarios` e `projetos`, índices de e-mail parciais (contas únicas na instalação, Solicitantes externos únicos por Organização), usuários de sistema por Organização, e a migração que põe tudo o que existe numa Organização `dedicada`. A sessão passa a carregar `organizacaoId`. Testes e cenários aceitam Organização.

Especificação: `.scratch/intervo-v6/spec.md` (história 5; "Organizações"). ADR 0004.

**Blocked by:** nenhum

**Status:** ready-for-agent

- [ ] Esquema e migração Drizzle; `ORGANIZACAO_NOME` opcional
- [ ] Teste da migração sobre dados da v5
- [ ] Usuários de sistema (automação, integração, metas) por Organização
- [ ] `Usuario` da sessão com `organizacaoId`
- [ ] `testes/atores.ts` e `testes/cenario.ts` com Organização; suíte atual passando
- [ ] `GLOSSARY.md`: Organização
