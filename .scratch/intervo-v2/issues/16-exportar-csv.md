# 16: Exportar CSV

**What to build:** Um botão exporta em CSV a lista de Chamados com os filtros da tela, e o Time também exporta os Itens do Backlog e das Sprints. O arquivo sai em UTF-8 com BOM e separador `;`, para abrir certo no Excel em português.

Especificação: `.scratch/intervo-v2/spec.md` (história 21; "Exportação CSV").

**Blocked by:** nenhum

**Status:** todo

- [ ] A rota reaproveita o caso de uso de listagem e aplica a mesma autorização
- [ ] Os mesmos filtros da tela (status, tipo, busca) valem para o arquivo
- [ ] Campos com `;`, aspas ou quebra de linha são escapados
- [ ] Valores começados por `=`, `+`, `-` ou `@` são neutralizados contra injeção de fórmula
- [ ] Usuário de negócio não exporta Itens
