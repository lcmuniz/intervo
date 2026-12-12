# 08: Importação por CSV

**What to build:** Administrador e Gerente importam Chamados e Itens de um CSV no mesmo formato da exportação. Uma prévia mostra os erros por linha, e a gravação é tudo ou nada.

Especificação: `.scratch/intervo-v3/spec.md` (história 13; "Importação por CSV").

**Blocked by:** nenhum

**Status:** needs-info

- [ ] Reaproveita `src/servidor/csv.ts`; UTF-8 com ou sem BOM, separador `;`
- [ ] Prévia com erros por linha antes de gravar
- [ ] Gravação em uma transação; qualquer erro cancela tudo
- [ ] Solicitante achado pelo e-mail; e-mail desconhecido é erro, nunca convite
- [ ] Chamados entram como Aberto e Itens no Backlog, com numeração seguindo a do Projeto
- [ ] Testes: arquivo exportado reimporta sem erro; linha inválida bloqueia a gravação
