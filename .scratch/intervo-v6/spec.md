# Intervo: sexta versão

Status: ready-for-agent

Vocabulário conforme `GLOSSARY.md`. Parte da quinta versão (`.scratch/intervo-v5/spec.md`), já entregue. Onde esta especificação contradiz as anteriores, vale esta. Decisão de arquitetura em `docs/adr/0004-organizacoes-numa-instalacao.md`.

## Problem Statement

Hoje cada instalação do Intervo atende uma só organização, e uma organização só começa a usar depois de falar com a EficazTech: alguém sobe uma instalação, cria o Administrador e combina a cobrança. Quem chega pelo site não tem como ver o sistema funcionando, nem testar com os próprios dados, nem assinar sozinho.

## Solution

Três coisas, nesta ordem:

1. **Demo pública.** Uma instalação à parte, com dados de exemplo, em que a pessoa entra com um clique como Gerente, Desenvolvedor ou Usuário de negócio, sem senha. Os dados voltam ao estado inicial toda noite.
2. **Organizações.** Uma instalação passa a atender várias **Organizações**, isoladas entre si. As instalações dedicadas que já existem continuam funcionando como hoje: a migração cria uma Organização com tudo o que já está no banco.
3. **Cadastro e assinatura online.** Numa instalação com cadastro público ligado, qualquer pessoa cria uma Organização e vira o Administrador dela, com **Teste grátis** de 14 dias sem cartão. Para continuar depois do teste, o Administrador escolhe um **Plano** (faixa de usuários) e paga pelo Asaas (Pix, boleto ou cartão recorrente). Sem pagamento, a Organização fica **Suspensa**: ninguém entra, exceto o Administrador na tela da Assinatura.

## User Stories

### Demo

1. Como visitante do site, quero abrir a demo e entrar com um clique em um papel, para ver o Intervo funcionando sem cadastro.
2. Como visitante, quero mexer à vontade na demo, sabendo que ela volta ao normal toda noite.

### Organizações

3. Como Administrador, quero ver e gerir só os Projetos, usuários e Chamados da minha Organização.
4. Como Solicitante externo, quero abrir Chamados em duas Organizações diferentes com o mesmo e-mail.
5. Como Administrador de uma instalação dedicada que já existe, quero que nada mude para mim depois da atualização.

### Cadastro e teste grátis

6. Como visitante, quero criar a minha Organização informando nome da organização, meu nome, e-mail e senha, aceitando os Termos de uso, e entrar em seguida.
7. Como Administrador em Teste grátis, quero ver quantos dias faltam e um botão para assinar.

### Assinatura

8. Como Administrador, quero escolher um Plano e pagar por Pix, boleto ou cartão numa página do Asaas, sem digitar cartão no Intervo.
9. Como Administrador, quero ver a situação da Assinatura, as faturas e o link de pagamento da fatura em aberto.
10. Como Administrador, quero trocar de Plano e cancelar a Assinatura pela tela.
11. Como Administrador, quero ser avisado por e-mail antes do fim do teste e quando uma fatura vencer.
12. Como Administrador, quero ser impedido de convidar além do limite do Plano, com a indicação de qual Plano comporta mais usuários.

## Implementation Decisions

### Demo pública

- Instalação própria (`intervo-demo` no Dokploy), com `MODO_DEMO=true`. Não é uma Organização dentro da instalação de produção: assim um erro da demo nunca encosta em dados de cliente.
- A tela de login mostra um botão por pessoa de exemplo ("Entrar como Gerente", etc.) e esconde e-mail, senha, "esqueci a senha" e Keycloak. O botão cria a sessão da pessoa de exemplo direto.
- Em modo demo: e-mail não sai (o `Correio` descarta), Webhooks de saída e Integração com Git ficam desligados, convites, troca de senha, duas etapas e Tokens de API ficam escondidos e recusados no caso de uso, e anexos ficam limitados a 1 MB.
- Um agendamento do Dokploy roda `scripts/semear-exemplo.mts` às 04:00, apagando e recriando os dados. Uma faixa no topo avisa: "Demonstração: os dados voltam ao início todo dia às 4h".

### Organizações

- Tabela `organizacoes`: `id`, `nome`, `slug` (único, usado nas URLs públicas), `criadaEm`, e os campos de assinatura (seção seguinte).
- `organizacao_id` direto em `usuarios` e `projetos`. As demais tabelas herdam pelo Projeto, Chamado, Item ou usuário; não ganham coluna.
- E-mail: único na instalação para contas que entram (papéis diferentes de `externo`); para Solicitantes externos, único por Organização. Índices parciais. Uma pessoa com conta em duas Organizações fica fora desta versão.
- Usuários de sistema (automação, integração, metas) passam a ser um por Organização, criados junto com ela.
- O `Usuario` da sessão passa a carregar `organizacaoId`. `exigirAcessoAoProjeto` confere a Organização antes do papel; o Administrador deixa de ter passe livre na instalação e passa a ter passe livre na Organização. Toda consulta fora dessa porta (listagens de Projetos e usuários, Triagem, destinatários de notificação, busca, regra de "ao menos um Administrador ativo") filtra pela Organização.
- URLs públicas: `/o/[slug]/abrir-chamado` lista só os Projetos públicos da Organização. `/abrir-chamado` continua funcionando enquanto a instalação tiver uma Organização só, para não quebrar links já divulgados. `/acompanhar/[codigo]`, `/webhooks/git/[projetoId]` e a API não mudam: os identificadores já são globais.
- Chave do limite de tentativas do formulário externo inclui a Organização.
- Jobs continuam percorrendo a instalação inteira; o que muda é que cada e-mail e cada ação usam o usuário de sistema da Organização do Projeto.
- Migração: cria a Organização com `nome` vindo de `ORGANIZACAO_NOME` (padrão "Minha organização") e `slug` derivado, liga a ela todos os usuários e Projetos, e marca a Assinatura como `dedicada` (nunca cobrada).
- Keycloak continua configurado por variável de ambiente e só é permitido em instalação com uma Organização. Instalação com cadastro público não usa Keycloak.

### Cadastro público e Teste grátis

- Ligado por `CADASTRO_PUBLICO=true`. Sem a variável, `/criar-conta` dá 404 e tudo funciona como hoje.
- `/criar-conta`: nome da organização, nome, e-mail, senha e aceite dos Termos de uso (com data e versão gravadas na Organização). Cria a Organização, o Administrador e os usuários de sistema numa transação, e já entra.
- Proteções: o mesmo limite de tentativas por origem do login, campo isca (`CAMPO_ISCA`) e e-mail de confirmação antes do primeiro convite de outra pessoa.
- Teste grátis de 14 dias, sem cartão, com limite do maior Plano. E-mail 3 dias antes do fim e no dia.
- O Administrador ainda é obrigado a usar duas etapas, como hoje, a partir do segundo login.

### Planos e Assinatura

- Planos fixos no código (`src/casos-de-uso/planos.ts`): faixas de até 5, 20 e 50 usuários, mensais. Preço em centavos por faixa; valores a definir antes de ligar a cobrança. Conta como usuário toda conta ativa com papel diferente de `externo`. Solicitantes externos não contam.
- Situações da Assinatura, guardadas na Organização: `dedicada` (instalação dedicada, nunca cobrada), `teste`, `ativa`, `inadimplente` (fatura vencida há até 7 dias: acesso normal com aviso), `suspensa` (teste acabado sem assinatura, fatura vencida há mais de 7 dias ou cancelada após o período pago). Suspensa: só o Administrador entra, e só na tela da Assinatura; os formulários públicos da Organização recusam Chamados novos.
- Asaas pela API v3, com a chave em `ASAAS_API_KEY` e `ASAAS_URL` (sandbox ou produção). O Intervo cria o cliente e a assinatura no Asaas e manda o Administrador para o link de pagamento do Asaas. O Intervo nunca vê número de cartão.
- Webhook do Asaas em `/webhooks/asaas`, autenticado pelo token configurado no Asaas (`ASAAS_WEBHOOK_TOKEN`, comparado em tempo constante). Eventos tratados: pagamento confirmado ou recebido, vencido, estornado, chargeback e assinatura removida. Cada evento é gravado com o id do Asaas antes de agir, e repetir um evento já gravado não faz nada. O desenho dos eventos segue o do Radar (`~/Desenvolvimento/radar`, onde já estão resolvidos reassinatura depois do corte, estorno e chargeback).
- Troca de Plano: vale na próxima fatura. Para uma faixa menor, só se os usuários ativos couberem nela.
- Cancelamento: vale no fim do período pago; até lá, acesso normal.
- Nota fiscal: emitida pelo Asaas, configurada na conta da EficazTech, fora do código.
- Dados de Organização suspensa ficam guardados por 90 dias e depois são apagados por um job, com aviso por e-mail 7 dias antes. (Prazo confirmado em 2026-12-17.)

### Site

- A página `/intervo/` do `site-eficaztech` ganha a tabela de Planos com preços, "Testar grátis por 14 dias" (para `/criar-conta`) e "Ver a demonstração" (para a demo).
- Termos de uso do serviço em `/intervo/termos/`, linkados no cadastro. A Política de privacidade ganha o caso do serviço por assinatura (a EficazTech continua operadora; a Organização cliente é a controladora).

## Testing Decisions

- Isolamento: um teste por caso de uso que lê ou altera dados, com duas Organizações (A e B) e o mesmo papel em cada uma: o ator de B não vê, não altera e recebe 404 para o recurso de A. `testes/atores.ts` e `testes/cenario.ts` passam a receber a Organização.
- Migração: teste que aplica a migração sobre um banco com dados da v5 e confere que tudo fica na Organização criada, com Assinatura `dedicada`.
- Asaas: cliente HTTP atrás de uma interface (`CobrancaAsaas`), com um falso nos testes. Os eventos do webhook são testados com os payloads de exemplo da documentação do Asaas, incluindo repetição e ordem trocada.
- Um percurso E2E: criar conta, criar Projeto, convidar, ver o aviso do Teste grátis, assinar (contra o falso), e ver a Organização suspensa quando o teste vence sem assinatura.
- Demo: um teste E2E com `MODO_DEMO=true` entra pelo botão e confere que convite e troca de senha estão recusados.

## Out of Scope

- Uma pessoa com conta em mais de uma Organização.
- Keycloak ou SSO por Organização.
- Domínio ou subdomínio próprio por Organização.
- Plano anual, cupom e desconto.
- Painel da EficazTech para gerir Organizações (por ora, consultas ao banco e o painel do Asaas).
- Migrar uma instalação dedicada existente para a instalação com cadastro público.

## Further Notes

Decisões tomadas no planejamento (17/12/2026):

- Multi-tenant numa instalação, não uma instalação por cliente.
- Gateway: Asaas, como no Radar.
- Demo pública numa instalação à parte, mais Teste grátis de 14 dias sem cartão.
- Planos por faixa de usuários.

Pendentes, a decidir antes de ligar a cobrança em produção:

- Preço de cada faixa.
- ~~Prazo de guarda dos dados de Organização suspensa~~: 90 dias, confirmado em 2026-12-17.
- ~~Endereços~~: cadastro público em intervo.apps.eficaztech.cloud (a instalação do Dokploy que já existe); demo em intervo.demo.eficaztech.cloud. Preços: R$ 49, 149 e 299. Decidido em 2026-12-17.

Termos novos para o `GLOSSARY.md`: **Organização**, **Plano**, **Assinatura**, **Teste grátis**, **Suspensa**, **Demo**.
