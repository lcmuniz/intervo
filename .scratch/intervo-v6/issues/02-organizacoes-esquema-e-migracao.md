# 02: Organizações: esquema e migração

**What to build:** Tabela `organizacoes`, `organizacao_id` em `usuarios` e `projetos`, índices de e-mail parciais (contas únicas na instalação, Solicitantes externos únicos por Organização), usuários de sistema por Organização, e a migração que põe tudo o que existe numa Organização `dedicada`. A sessão passa a carregar `organizacaoId`. Testes e cenários aceitam Organização.

Especificação: `.scratch/intervo-v6/spec.md` (história 5; "Organizações"). ADR 0004.

**Blocked by:** nenhum

**Status:** done

- [x] Esquema e migração Drizzle; `ORGANIZACAO_NOME` opcional
- [x] Teste da migração sobre dados da v5
- [x] Usuários de sistema (automação, integração, metas) por Organização
- [x] `Usuario` da sessão com `organizacaoId`
- [x] `testes/atores.ts` e `testes/cenario.ts` com Organização; suíte atual passando
- [x] `GLOSSARY.md`: Organização

**Notas da entrega:**

- Migração `drizzle/0041_organizacoes.sql` cria sempre a Organização "Minha organização" (`dedicada`) e liga a ela todos os usuários e Projetos. `ORGANIZACAO_NOME` é aplicado no `preparar-banco` enquanto o slug ainda é o padrão.
- E-mail e username de conta: únicos na instalação (índices parciais `papel <> 'externo'`). Solicitante externo e usuário de sistema: únicos por Organização.
- Convite barra e-mail de conta de outra Organização, mesmo com convite pendente. Solicitante externo da mesma Organização vira conta no mesmo registro.
- Fica para o ticket 03: filtros de leitura por Organização (listagens, Triagem, busca, menções, notificações, gestão de usuários, "ao menos um Administrador ativo") e a Organização na chave do limite do formulário externo.
