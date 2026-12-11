# Intervo

Gestão do ciclo ágil de desenvolvimento dos projetos de uma organização, com um portal para a área de negócio abrir chamados e acompanhar o andamento deles nas sprints.

## Language

### Pessoas

**Administrador**:
Pessoa do time com alcance sobre todos os **Projetos**, responsável pela **Triagem**, pela **Ordem** do **Backlog** e pelos usuários.
_Avoid_: Gestor, gerente, product owner

**Desenvolvedor**:
Pessoa do time vinculada a **Projetos** específicos, que trabalha nos **Itens** e nas **Sprints** desses projetos.
_Avoid_: Programador, técnico, membro

**Usuário de negócio**:
Pessoa não técnica vinculada a **Projetos** específicos, que abre **Chamados** e acompanha o andamento deles.
_Avoid_: Cliente, área de negócio (como pessoa), demandante

**Solicitante**:
O **Usuário de negócio** que abriu um determinado **Chamado**.
_Avoid_: Autor, requerente, dono do chamado

**Time**:
O conjunto de **Administradores** e **Desenvolvedores**, em oposição aos **Usuários de negócio**.
_Avoid_: Equipe técnica, TI

### Estrutura

**Projeto**:
Um sistema ou produto em desenvolvimento, que reúne seus próprios **Chamados**, **Backlog** e **Sprints**.
_Avoid_: Sistema, produto, squad

**Chamado**:
Um pedido registrado por um **Usuário de negócio** em um **Projeto**, na linguagem do negócio. É atendido por zero ou mais **Itens**.
_Avoid_: Ticket, demanda, solicitação, issue

**Tipo de chamado**:
A natureza do **Chamado**: problema (algo que não funciona) ou funcionalidade (algo novo).
_Avoid_: Categoria, classificação

**Urgência**:
O grau de pressa (Baixa, Média ou Alta) que o **Solicitante** atribui ao **Chamado**. É uma informação para o **Time**, não uma posição na fila.
_Avoid_: Prioridade, severidade

**Item**:
Uma unidade de trabalho do **Time** em um **Projeto**, na linguagem técnica. Pertence a no máximo um **Chamado** e pode não ter nenhum.
_Avoid_: Tarefa, card, issue, história (como nome genérico)

**Tipo de item**:
A natureza do **Item**: história, defeito ou tarefa técnica.
_Avoid_: Categoria

**Backlog**:
A lista ordenada dos **Itens** de um **Projeto** que não estão em nenhuma **Sprint**.
_Avoid_: Fila, pendências

**Ordem**:
A posição de um **Item** no **Backlog**, definida pelo **Administrador**. Distinta da **Urgência**.
_Avoid_: Prioridade, ranking

**Sprint**:
Um período de trabalho de um **Projeto**, com datas de início e fim, ao qual **Itens** são atribuídos. Cada **Projeto** tem no máximo uma sprint ativa.
_Avoid_: Iteração, ciclo

**Quadro**:
A visão dos **Itens** da **Sprint** ativa organizados por **Status do item**, restrita ao **Time**.
_Avoid_: Kanban, board

### Ciclo de vida

**Triagem**:
A decisão do **Administrador** sobre um **Chamado** recém-aberto: aceitar, recusar ou pedir mais informações ao **Solicitante**.
_Avoid_: Análise inicial, aprovação

**Recusa**:
O desfecho da **Triagem** em que o **Chamado** não será atendido, sempre acompanhado de um motivo visível ao negócio.
_Avoid_: Rejeição, cancelamento

**Status do chamado**:
A situação de um **Chamado**: Aberto, Em análise, Planejado, Em desenvolvimento, Concluído ou Recusado. De Planejado em diante decorre da situação dos **Itens** vinculados, e não de escolha manual.
_Avoid_: Estado, fase, etapa

**Status do item**:
A situação de um **Item** dentro da **Sprint**: A fazer, Em andamento, Em revisão ou Concluído.
_Avoid_: Estado, coluna

**Reabertura**:
O retorno de um **Chamado** Concluído ou Recusado para Em análise, feito pelo **Administrador**.
_Avoid_: Reativação

**Previsão**:
A data esperada de conclusão de um **Chamado**: o fim da **Sprint** mais distante entre as de seus **Itens**. Um chamado sem **Item** em **Sprint** não tem previsão.
_Avoid_: Prazo, data de entrega, estimativa

**Progresso da sprint**:
O percentual de **Itens** concluídos de uma **Sprint**, visível ao **Usuário de negócio** junto dos **Chamados** contemplados.
_Avoid_: Burndown, andamento

### Comunicação

**Comentário público**:
Uma mensagem em um **Chamado** visível ao **Time** e aos **Usuários de negócio** do **Projeto**.
_Avoid_: Resposta, mensagem

**Comentário interno**:
Uma mensagem em um **Chamado** visível apenas ao **Time**.
_Avoid_: Nota, observação privada

**Linha do tempo**:
O registro, visível ao negócio, das mudanças de **Status do chamado** e dos vínculos com **Itens**, com autor e data.
_Avoid_: Histórico, auditoria, log
