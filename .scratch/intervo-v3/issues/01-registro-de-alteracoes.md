# 01: Registro de alterações

**What to build:** Cada edição de Chamado, Item ou comentário grava quem mudou qual campo, quando, e os valores anterior e novo. O Time vê isso numa aba "Alterações" no Chamado e no Item. A edição de comentário passa a guardar o texto anterior.

Especificação: `.scratch/intervo-v3/spec.md` (histórias 1 e 2; "Registro de alterações").

**Blocked by:** nenhum

**Status:** needs-info

- [ ] Tabela `alteracoes` com entidade, id, campo, valor anterior, valor novo, autor e instante
- [ ] Um auxiliar único compara antes e depois e grava na mesma transação da edição
- [ ] Cobre os campos editáveis de Chamado e Item e o texto do comentário; status segue só na Linha do tempo
- [ ] Aba "Alterações" visível só ao Time
- [ ] Testes: cada edição gera as linhas certas; edição sem mudança não gera nada; o negócio não vê a aba
- [ ] Atualizar `GLOSSARY.md` com Registro de alterações
