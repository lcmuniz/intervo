# 01: Registro de alterações

**What to build:** Cada edição de Chamado, Item ou comentário grava quem mudou qual campo, quando, e os valores anterior e novo. O Time vê isso numa aba "Alterações" no Chamado e no Item. A edição de comentário passa a guardar o texto anterior.

Especificação: `.scratch/intervo-v3/spec.md` (histórias 1 e 2; "Registro de alterações").

**Blocked by:** nenhum

**Status:** done

- [x] Tabela `alteracoes` com entidade, id, campo, valor anterior, valor novo, autor e instante
- [x] Um auxiliar único compara antes e depois e grava na mesma transação da edição
- [x] Cobre os campos editáveis de Chamado e Item e o texto do comentário; status segue só na Linha do tempo
- [x] Aba "Alterações" visível só ao Time
- [x] Testes: cada edição gera as linhas certas; edição sem mudança não gera nada; o negócio não vê a aba
- [x] Atualizar `GLOSSARY.md` com Registro de alterações

## Notas da implementação

- Tabela `alteracoes` (migração `0029`) com `chamado_id` ou `item_id` (exatamente um, garantido por `CHECK`) e `comentario_id` nas edições de comentário, que ficam no Chamado do comentário.
- `src/casos-de-uso/alteracoes.ts`: `registrarAlteracoes` grava só os campos que mudaram; `listarAlteracoesDoChamado` e `listarAlteracoesDoItem` recusam quem não é do Time.
- Os valores ficam como texto legível no momento da mudança (nome do responsável, "#3 Título" do Chamado, nome da Sprint). Tipo e Urgência ficam como código e a tela traduz.
- `comAlteracoesDoItem` (em `itens.ts`) lê o Item antes e depois da edição, dentro da transação. É usado por `editarItem` e `moverItemParaSprint`.
- `editarChamado` passou a reler o Chamado com trava antes de gravar. `editarComentario` ignora o salvamento sem mudança: não marca "editado" nem grava alteração.
- Ficam fora do registro as saídas em lote para o Backlog no encerramento e no cancelamento de Sprint, que são efeitos da operação da Sprint, e não edições do Item.
- Seção "Alterações" no fim das páginas do Chamado e do Item, visível só ao Time. Descrição e comentário mostram antes e depois sob demanda.
- e2e: `e2e/comentarios.spec.ts` confere que o negócio não vê a seção e que o Time vê o texto anterior.
