# 03: Automações e Lembrar homologação

**What to build:** Um catálogo fixo de Automações que o Gerente liga e ajusta nas Configurações do Projeto. A primeira regra, Lembrar homologação, manda e-mail aos Usuários de negócio do Projeto quando um Chamado passa N dias Em homologação, uma vez por passagem, e registra o lembrete na Linha do tempo.

Especificação: `.scratch/intervo-v4/spec.md` (histórias 7 a 10; "Automações" e "Lembrar homologação").

**Blocked by:** nenhum

**Status:** done

- [x] Catálogo no código (chave, nome, descrição, parâmetros com padrão) e tabela `automacoes` por Projeto, com migração
- [x] Seção "Automações" nas Configurações, só para Administrador e Gerente do Projeto
- [x] Comando `pnpm automacoes`, agendado de hora em hora, que roda as regras ligadas nos Projetos ativos
- [x] Lembrar homologação: N padrão 3 (1 a 30), destinatários sem repetição; Solicitante externo não recebe
- [x] Evento `lembrete_de_homologacao` na Linha do tempo, feito por "Automação", que também evita repetição
- [x] Testes: idempotência, nova passagem depois de reprovação, regra desligada, Projeto arquivado
- [x] README (agendamento)
- [x] Atualizar `GLOSSARY.md` com Automação e Lembrete de homologação

## Notas da implementação

- Catálogo em `CATALOGO` (`src/casos-de-uso/automacoes.ts`), com parâmetros numéricos (nome, unidade, padrão, mínimo, máximo). A tela e a validação saem dele; uma regra nova entra no catálogo e em `rodarAutomacoes`.
- Tabela `automacoes` com chave (Projeto, regra) e parâmetros em `jsonb`. Sem linha, a regra está desligada e vale o padrão.
- Destinatários: os Usuários de negócio ativos vinculados ao Projeto, que são quem pode homologar. O Solicitante já está entre eles quando é do negócio. O Solicitante externo ficou de fora porque não aceita nem reprova; a spec foi ajustada.
- A passagem começa no último evento de status (`carregarUltimaMudancaDeStatus`, a mesma conta do Chamado parado). O evento `lembrete_de_homologacao` gravado depois dessa entrada impede repetir; a gravação trava o Chamado (`FOR UPDATE`) para que duas execuções simultâneas não gravem dois. Os e-mails saem depois do commit: se o envio falhar, o lembrete não é refeito.
- O autor do evento é o usuário de sistema "Automação" (`automacao@intervo.invalid`), criado na primeira vez como os de Integração e Metas.
