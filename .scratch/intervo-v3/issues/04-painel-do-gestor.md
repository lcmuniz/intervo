# 04: Painel do gestor

**What to build:** Uma página `/painel` reúne, por Projeto, os Chamados parados, a Triagem pendente, as metas perto e estouradas, a Sprint ativa com progresso e as últimas avaliações. Cada número leva à lista já filtrada.

Especificação: `.scratch/intervo-v3/spec.md` (história 8; "Painel do gestor").

**Blocked by:** 03

**Status:** done

- [x] Administrador vê todos os Projetos; Gerente vê os vinculados; os demais papéis não acessam
- [x] Reaproveita `listarChamados`, a Triagem e o Progresso da sprint, sem tabela nova
- [x] Layout denso, um bloco por Projeto, com link para a lista filtrada em cada contagem
- [x] Entrada na navegação principal para quem tem acesso
- [x] Testes: escopo por papel e contagens batendo com as listas
- [x] Atualizar `GLOSSARY.md` com Painel do gestor

## Notas da implementação

- `obterPainel` (`src/casos-de-uso/painel.ts`) só junta casos de uso existentes: `listarProjetos`, `listarChamadosAguardandoTriagem`, `listarChamados` e `obterProgressoDasSprints`. As avaliações vêm de uma consulta direta em `chamados`, sem tabela nova.
- Para as contagens de metas baterem com a lista, `listarChamados` ganhou `alertaDeMeta` (só para o Time) e o filtro `prazo` passou a aceitar "perto" e "estourada".
- Os links do painel levam `status=` vazio para a lista ignorar o status lembrado no cookie.
- A contagem da Triagem leva à página da Triagem, que junta todos os Projetos: ela não filtra por Projeto.
