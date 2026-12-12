# 03: Automações e Lembrar homologação

**What to build:** Um catálogo fixo de Automações que o Gerente liga e ajusta nas Configurações do Projeto. A primeira regra, Lembrar homologação, manda e-mail ao Solicitante e aos Usuários de negócio do Projeto quando um Chamado passa N dias Em homologação, uma vez por passagem, e registra o lembrete na Linha do tempo.

Especificação: `.scratch/intervo-v4/spec.md` (histórias 7 a 10; "Automações" e "Lembrar homologação").

**Blocked by:** nenhum

**Status:** todo

- [ ] Catálogo no código (chave, nome, descrição, parâmetros com padrão) e tabela `automacoes` por Projeto, com migração
- [ ] Seção "Automações" nas Configurações, só para Administrador e Gerente do Projeto
- [ ] Comando `pnpm automacoes`, agendado de hora em hora, que roda as regras ligadas nos Projetos ativos
- [ ] Lembrar homologação: N padrão 3 (1 a 30), destinatários sem repetição, Solicitante externo pelo link de acompanhamento
- [ ] Evento `lembrete_de_homologacao` na Linha do tempo, feito por "Automação", que também evita repetição
- [ ] Testes: idempotência, nova passagem depois de reprovação, regra desligada, Projeto arquivado
- [ ] README (agendamento)
- [ ] Atualizar `GLOSSARY.md` com Automação e Lembrete de homologação
