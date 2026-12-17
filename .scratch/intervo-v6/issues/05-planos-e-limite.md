# 05: Planos e limite de usuários

**What to build:** `planos.ts` com as faixas de 5, 20 e 50 usuários. Convite e reativação recusados acima do limite do Plano, com mensagem indicando o Plano que comporta.

Especificação: `.scratch/intervo-v6/spec.md` (história 12; "Planos e Assinatura").

**Blocked by:** 03

**Status:** done

- [x] Contagem: contas ativas com papel diferente de `externo`
- [x] Recusa no caso de uso (tela e API)
- [x] Assinatura `dedicada` sem limite
- [x] `GLOSSARY.md`: Plano

**Notas da entrega:**

- Coluna `organizacoes.plano` (enum `ate-5`, `ate-20`, `ate-50`), nula até assinar. Teste grátis e Organização sem Plano usam o limite do maior.
- Convite pendente conta como usuário (é conta ativa); reenviar o convite não conta de novo.
- Preços em `PLANOS` ainda `null`: definir antes da cobrança (ticket 06).
- Corrida: dois convites simultâneos podem passar do limite por um (anotado com `shortcut:`).
