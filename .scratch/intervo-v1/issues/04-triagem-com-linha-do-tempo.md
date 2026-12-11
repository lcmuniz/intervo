# 04: Triagem com Linha do tempo

**What to build:** O Administrador vê a fila de Chamados Abertos de todos os Projetos e decide cada um: aceita (o Chamado passa a Em análise) ou recusa com motivo obrigatório, opcionalmente apontando para o Chamado original quando for duplicado. O negócio vê o motivo da Recusa e a Linha do tempo do Chamado, com quem mudou o status e quando. Depois da Triagem, o Solicitante não edita mais o Chamado.

Pedir mais informações não é um status: fica para a fatia de comentários, e o Chamado permanece Aberto.

Especificação: `.scratch/intervo-v1/spec.md` (histórias 17, 21 a 24, 26, 28, 62).

**Blocked by:** 03

**Status:** ready-for-agent

- [ ] Administrador vê a fila de Chamados Abertos de todos os Projetos, do mais antigo para o mais novo
- [ ] Aceitar leva o Chamado de Aberto a Em análise
- [ ] Recusar exige motivo; sem motivo a operação é recusada
- [ ] A Recusa pode apontar para outro Chamado do mesmo Projeto como original do duplicado, e a página mostra o link
- [ ] O motivo da Recusa é visível ao negócio na página do Chamado
- [ ] Depois da Triagem, o Solicitante não consegue editar título, descrição nem Urgência
- [ ] Cada mudança de status gera um evento na Linha do tempo com autor e data, visível ao negócio
- [ ] Desenvolvedor e Usuário de negócio não executam Triagem; testes cobrem a recusa
- [ ] Só é possível fazer Triagem de Chamado Aberto
