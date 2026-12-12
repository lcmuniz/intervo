# 10: Destaque de Chamado parado

**What to build:** Chamados há mais dias do que o limite do Projeto em Recebido, Aberto ou Em homologação aparecem destacados na Triagem e na lista de Chamados. Os limites ficam em Configurações do Projeto. É um sinal visual, sem envio de nada.

Especificação: `.scratch/intervo-v2/spec.md` (história 15; "Chamado parado").

**Blocked by:** nenhum

**Status:** done

- [x] Limites por Projeto com padrão de 3 dias para Recebido/Aberto e 5 para Em homologação, editáveis em Configurações
- [x] A contagem parte do último evento de status do Chamado
- [x] Destaque na Triagem e na lista de Chamados, com quantos dias está parado
- [x] Filtro "parados" na lista de Chamados
- [x] Atualizar `GLOSSARY.md` com Chamado parado

## Notas da implementação

- Colunas `dias_ate_parado_na_entrada` (padrão 3) e `dias_ate_parado_na_homologacao` (padrão 5) em `projetos` (migração `0022`).
- `src/casos-de-uso/parados.ts`: `diasParado` (regra pura), `carregarUltimaMudancaDeStatus` (último evento de status, e a abertura conta como o primeiro) e `configurarLimitesDeParado` (Administrador ou Gerente do Projeto, inteiros de 1 a 365).
- Parado é passar do limite, não chegar nele: com limite de 3 dias, um Chamado aberto há exatamente 3 dias ainda não aparece.
- `listarChamados` devolve `paradoHaDias` e aceita o filtro `parados`; a Triagem também devolve `paradoHaDias`. `LinhaDeChamado` mostra o selo "Parado há N dias".
- Não há e2e do destaque, porque depende de passar dias; os testes unitários cobrem a regra, a lista, o filtro e a Triagem.
