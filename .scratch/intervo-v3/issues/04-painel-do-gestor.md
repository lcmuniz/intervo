# 04: Painel do gestor

**What to build:** Uma página `/painel` reúne, por Projeto, os Chamados parados, a Triagem pendente, as metas perto e estouradas, a Sprint ativa com progresso e as últimas avaliações. Cada número leva à lista já filtrada.

Especificação: `.scratch/intervo-v3/spec.md` (história 8; "Painel do gestor").

**Blocked by:** 03

**Status:** todo

- [ ] Administrador vê todos os Projetos; Gerente vê os vinculados; os demais papéis não acessam
- [ ] Reaproveita `listarChamados`, a Triagem e o Progresso da sprint, sem tabela nova
- [ ] Layout denso, um bloco por Projeto, com link para a lista filtrada em cada contagem
- [ ] Entrada na navegação principal para quem tem acesso
- [ ] Testes: escopo por papel e contagens batendo com as listas
- [ ] Atualizar `GLOSSARY.md` com Painel do gestor
