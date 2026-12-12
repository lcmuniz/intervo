# 16: Exportar CSV

**What to build:** Um botão exporta em CSV a lista de Chamados com os filtros da tela, e o Time também exporta os Itens do Backlog e das Sprints. O arquivo sai em UTF-8 com BOM e separador `;`, para abrir certo no Excel em português.

Especificação: `.scratch/intervo-v2/spec.md` (história 21; "Exportação CSV").

**Blocked by:** nenhum

**Status:** done

- [x] A rota reaproveita o caso de uso de listagem e aplica a mesma autorização
- [x] Os mesmos filtros da tela (status, tipo, busca) valem para o arquivo
- [x] Campos com `;`, aspas ou quebra de linha são escapados
- [x] Valores começados por `=`, `+`, `-` ou `@` são neutralizados contra injeção de fórmula
- [x] Usuário de negócio não exporta Itens

## Notas da implementação

- `src/servidor/csv.ts`: `gerarCsv` (BOM, ";", CRLF, aspas quando há ";", aspas ou quebra de linha, e apóstrofo na frente de texto começado por =, +, -, @, tabulação ou retorno) e `respostaCsv` (download sem cache).
- Rotas `/projetos/[id]/exportar/chamados` e `/projetos/[id]/exportar/itens`. Usam `listarChamados`, `listarBacklog` e `listarSprints`, então a autorização é a mesma das telas; sem sessão ou sem acesso, respondem 404.
- O botão "Exportar CSV" da lista de Chamados leva os filtros da tela, inclusive o status lembrado no cookie e o filtro de parados. "Exportar Itens (CSV)" fica no Backlog e em Sprints, com uma coluna "Onde" (nome da Sprint ou Backlog).
