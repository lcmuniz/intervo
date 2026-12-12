# 08: Importação por CSV

**What to build:** Administrador e Gerente importam Chamados e Itens de um CSV no mesmo formato da exportação. Uma prévia mostra os erros por linha, e a gravação é tudo ou nada.

Especificação: `.scratch/intervo-v3/spec.md` (história 13; "Importação por CSV").

**Blocked by:** nenhum

**Status:** done

- [x] Reaproveita `src/servidor/csv.ts`; UTF-8 com ou sem BOM, separador `;`
- [x] Prévia com erros por linha antes de gravar
- [x] Gravação em uma transação; qualquer erro cancela tudo
- [x] Solicitante achado pelo e-mail; e-mail desconhecido é erro, nunca convite
- [x] Chamados entram como Aberto e Itens no Backlog, com numeração seguindo a do Projeto
- [x] Testes: arquivo exportado reimporta sem erro; linha inválida bloqueia a gravação

## Notas da implementação

- `lerCsv` em `src/servidor/csv.ts` lê o que `gerarCsv` gera: BOM opcional, `;`, aspas, CRLF ou LF. O apóstrofo que a exportação põe na frente de fórmulas sai na leitura, para o arquivo voltar igual.
- `src/casos-de-uso/importacao.ts`: `conferirImportacao` (prévia) e `importar` (uma transação). A primeira coluna do cabeçalho decide o tipo: "Número" para Chamados, "Item" para Itens. Tipo e Urgência são lidos pelo nome mostrado na tela.
- Para o arquivo exportado reimportar sem erro, a exportação de Chamados ganhou "Descrição" e, só para o Time, "E-mail do Solicitante"; a de Itens ganhou "Descrição". As listas não carregam esses campos; uma consulta à parte os busca na hora de exportar.
- O Solicitante precisa ser Usuário de negócio ativo e vinculado ao Projeto. E-mail desconhecido é erro, nunca convite.
- `gravarChamado` foi dividido: `inserirChamado` faz o trabalho dentro de uma transação aberta, e a importação o chama para cada linha.
- A importação não envia as notificações de Chamado aberto nem de Item atribuído: um lote geraria uma enxurrada de avisos. Responsável, Chamado de origem, Sprint e Status do arquivo de Itens são ignorados.
- O arquivo vai para a ação de servidor como texto; o limite de corpo das ações do Next (1 MB por padrão) limita o tamanho do arquivo.
- Página `projetos/[id]/importar`, com links "Importar CSV" na lista de Chamados e "Importar Itens (CSV)" no Backlog, só para gestores e em Projeto ativo. Teste de ponta a ponta em `e2e/importacao.spec.ts`.
