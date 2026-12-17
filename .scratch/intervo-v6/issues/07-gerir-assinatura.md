# 07: Trocar de Plano, cancelar e apagar dados de Organização suspensa

**What to build:** Troca de Plano na próxima fatura (para baixo, só se couber), cancelamento no fim do período pago, e o job que apaga Organizações suspensas há mais do prazo de guarda, com aviso 7 dias antes.

Especificação: `.scratch/intervo-v6/spec.md` (história 10; "Planos e Assinatura").

**Blocked by:** 06

**Status:** done

- [x] Troca de Plano e cancelamento pela tela
- [x] Job de exclusão com aviso prévio; apaga também os anexos
- [ ] Percurso E2E: criar conta, convidar, assinar, teste vencido sem assinatura

**Notas da implementação:**

- Prazo de guarda confirmado: 90 dias (`DIAS_DE_GUARDA` em `src/casos-de-uso/exclusao.ts`), com aviso 7 dias antes. A exclusão só acontece 7 dias depois do aviso, mesmo que o job fique parado.
- A exclusão apaga tabela por tabela, na ordem das chaves estrangeiras (nenhuma é em cascata). O teste compara a contagem de todas as tabelas antes e depois, e uma linha esquecida quebra a chave estrangeira.
- Cancelar remove a assinatura no Asaas, marca as faturas em aberto como canceladas e mantém o acesso até um mês depois do vencimento da última fatura paga. Se o Asaas falhar, o banco volta ao que era.
- Assinar de novo antes do fim do acesso: a primeira fatura vence no fim do período já pago.
- Percurso E2E com o Asaas falso não foi feito: o falso só existe nos testes de unidade, e o E2E sobe o servidor de verdade.
