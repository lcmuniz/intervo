# 08: Site: Planos, teste grátis, demo e Termos de uso

**What to build:** No `site-eficaztech`, tabela de Planos com preços, botões "Testar grátis por 14 dias" e "Ver a demonstração", Termos de uso em `/intervo/termos/` e a Política de privacidade cobrindo o serviço por assinatura.

Especificação: `.scratch/intervo-v6/spec.md` ("Site").

**Blocked by:** 01, 04, e preços definidos

**Status:** done (site publicado em 2026-12-17; Termos aguardam revisão jurídica)

- [x] Tabela de Planos
- [x] Links para `/criar-conta` e para a demo
- [x] Termos de uso (revisão jurídica recomendada antes de publicar)
- [x] Política de privacidade atualizada

**Notas da implementação:**

- Preços decididos em 2026-12-17: R$ 49, R$ 149 e R$ 299 por mês (Até 5, 20 e 50 usuários), em `PLANOS` e no site.
- Cadastro público na instalação do Dokploy que já existe: `https://intervo.apps.eficaztech.cloud/criar-conta`. A Organização atual continua dedicada.
- Site (`site-eficaztech`): tabela de Planos em `intervo/#contratacao`, botões "Testar grátis por 14 dias", FAQ do fim do teste, `intervo/termos/` (versão 2026-12, igual a `VERSAO_DOS_TERMOS`) e a Política de privacidade com a assinatura, o Asaas e a exclusão em 90 dias.
- Publicar o site só depois de o app com cadastro público estar no ar, senão os botões levam a um 404.
