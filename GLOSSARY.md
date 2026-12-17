# Intervo

Gestão do ciclo ágil de desenvolvimento dos projetos de uma organização, com um portal para a área de negócio abrir chamados e acompanhar o andamento deles nas sprints.

## Language

### Pessoas

**Administrador**:
Pessoa do time com alcance sobre todos os **Projetos**, responsável pela **Triagem**, pela **Ordem** do **Backlog** e pelos usuários.
_Avoid_: Gestor, product owner

**Gerente**:
Pessoa do time vinculada a **Projetos** específicos, que conduz o trabalho neles: faz a **Triagem**, define a **Ordem** do **Backlog** e reabre **Chamados**, além do que faz um **Desenvolvedor**. Não cria Projetos nem usuários.
_Avoid_: Gestor, líder técnico, coordenador

**Desenvolvedor**:
Pessoa do time vinculada a **Projetos** específicos, que trabalha nos **Itens** e nas **Sprints** desses projetos.
_Avoid_: Programador, técnico, membro

**Usuário de negócio**:
Pessoa não técnica vinculada a **Projetos** específicos, que abre **Chamados** e acompanha o andamento deles.
_Avoid_: Cliente, área de negócio (como pessoa), demandante

**Solicitante**:
O **Usuário de negócio** que abriu um determinado **Chamado**.
_Avoid_: Autor, requerente, dono do chamado

**Solicitante externo**:
Pessoa de fora da organização, usuária final de um sistema, que abre um **Chamado** pelo formulário público sem entrar no Intervo, informando o **Projeto público**, nome e e-mail. Acompanha o Chamado por um link enviado por e-mail, onde lê os comentários dirigidos a ela e responde. Recebe o desfecho (Concluído, Recusado ou Cancelado) por e-mail.
_Avoid_: Cliente, usuário anônimo, visitante

**Time**:
O conjunto de **Administradores**, **Gerentes** e **Desenvolvedores**, em oposição aos **Usuários de negócio**.
_Avoid_: Equipe técnica, TI

**Verificação em duas etapas**:
O código de 6 dígitos de um aplicativo autenticador pedido no login. Opcional para todos os papéis: cada pessoa liga e desliga a sua. Quem a ativa recebe dez códigos de recuperação, de uso único, para quando perder o celular; o **Administrador** pode redefini-la.
_Avoid_: 2FA, autenticação em dois fatores, token

### Estrutura

**Organização**:
O cliente de uma instalação do Intervo: reúne os seus usuários e **Projetos**, isolados das outras Organizações da mesma instalação. Uma instalação dedicada tem uma só. O e-mail de quem entra é único na instalação; o de um **Solicitante externo** é único só dentro da Organização, então a mesma pessoa pode abrir Chamados em duas.
_Avoid_: Tenant, cliente, empresa, conta

**Plano**:
A faixa de usuários que a **Organização** assina: até 5, 20 ou 50. Contam as contas ativas, convites pendentes incluídos; **Solicitantes externos** não contam. No **Teste grátis** vale o limite do maior Plano; a instalação dedicada não tem limite.
_Avoid_: Pacote, licença, tier

**Assinatura**:
O pagamento mensal de um **Plano** pela **Organização**, cobrado pelo Asaas. Situações: dedicada (nunca cobrada), Teste grátis, ativa, inadimplente (fatura vencida há até 7 dias, com acesso normal e aviso) e **Suspensa**. Só o **Administrador** vê e gere a Assinatura.
_Avoid_: Contrato, mensalidade, licença

**Teste grátis**:
Os 14 primeiros dias de uma **Organização** criada pelo cadastro público, sem cartão. O **Administrador** vê quantos dias faltam e recebe um e-mail 3 dias antes do fim e outro no fim.
_Avoid_: Trial, período de avaliação, demo

**Suspensa**:
A situação da **Organização** cujo **Teste grátis** acabou sem **Assinatura**, com fatura vencida há mais de 7 dias, estornada ou com a Assinatura removida. Ninguém entra, exceto o **Administrador**, e só na tela da Assinatura; o formulário público recusa Chamados novos. Os dados ficam guardados por 90 dias e depois são apagados, com aviso por e-mail 7 dias antes.
_Avoid_: Bloqueada, cancelada, inativa

**Projeto**:
Um sistema ou produto em desenvolvimento, que reúne seus próprios **Chamados**, **Backlog** e **Sprints**.
_Avoid_: Sistema, produto, squad

**Projeto público**:
Um **Projeto** que aceita **Chamados** de **Solicitantes externos** pelo formulário público. Só isso é público: o conteúdo do Projeto continua restrito a quem tem acesso a ele. Quando deixa de ser público, não recebe novos Chamados externos, mas os já abertos seguem até o desfecho.
_Avoid_: Projeto interno, projeto externo, projeto aberto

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
Uma unidade de trabalho do **Time** em um **Projeto**, na linguagem técnica. Pertence a no máximo um **Chamado** e pode não ter nenhum. Tem um número sequencial no Projeto, mostrado como I-42.
_Avoid_: Tarefa, card, issue, história (como nome genérico)

**Tipo de item**:
A natureza do **Item**: história, defeito ou tarefa técnica.
_Avoid_: Categoria

**Backlog**:
A lista ordenada dos **Itens** de um **Projeto** que não estão em nenhuma **Sprint**.
_Avoid_: Fila, pendências

**Ordem**:
A posição de um **Item** no **Backlog**, definida pelo **Administrador** ou pelo **Gerente**. Distinta da **Urgência**.
_Avoid_: Prioridade, ranking

**Sprint**:
Um período de trabalho de um **Projeto**, com datas de início e fim, ao qual **Itens** são atribuídos. Cada **Projeto** tem no máximo uma sprint ativa.
_Avoid_: Iteração, ciclo

**Sprint cancelada**:
Uma **Sprint** planejada que o **Time** desistiu de fazer. Os **Itens** dela voltam ao **Backlog**, ela não é apagada e o número dela não é reaproveitado. Só uma sprint planejada pode ser cancelada.

**Quadro**:
A visão dos **Itens** da **Sprint** ativa organizados por **Status do item**, restrita ao **Time**.
_Avoid_: Kanban, board

### Ciclo de vida

**Repasse**:
A decisão de um **Usuário de negócio** de levar à **Triagem** um **Chamado** de **Solicitante externo**: ele passa de Recebido a Aberto. Se o pedido não fizer sentido, o negócio usa o **Cancelamento** em vez do Repasse.
_Avoid_: Encaminhamento, aprovação

**Triagem**:
A decisão do **Administrador** ou do **Gerente** sobre um **Chamado** recém-aberto: aceitar, recusar ou pedir mais informações ao **Solicitante**.
_Avoid_: Análise inicial, aprovação

**Recusa**:
O desfecho da **Triagem** em que o **Chamado** não será atendido, sempre acompanhado de um motivo visível ao negócio.
_Avoid_: Rejeição

**Cancelamento**:
A desistência de um **Chamado** por qualquer **Usuário de negócio** vinculado ao **Projeto**, em qualquer status menos Concluído, sempre com um motivo e o registro de quem cancelou. Não é **Recusa**: quem decide é o negócio, não o **Time**.
_Avoid_: Desistência, exclusão

**Status do chamado**:
A situação de um **Chamado**: Recebido (só os de **Solicitante externo**, até o **Repasse**), Aberto, Em análise, Planejado, Em desenvolvimento, Em homologação, Concluído, Recusado ou Cancelado. De Planejado a Em homologação decorre da situação dos **Itens** vinculados, e não de escolha manual. Concluído depende do aceite na **Homologação**.
_Avoid_: Estado, fase, etapa

**Status do item**:
A situação de um **Item** dentro da **Sprint**: A fazer, Em andamento, Em revisão ou Concluído.
_Avoid_: Estado, coluna

**Reabertura**:
O retorno de um **Chamado** Concluído ou Recusado para Em análise, feito pelo **Administrador** ou pelo **Gerente**.
_Avoid_: Reativação

**Homologação**:
A conferência da entrega pelo negócio. Quando o **Time** conclui todos os **Itens** de um **Chamado**, ele fica Em homologação até qualquer **Usuário de negócio** vinculado ao **Projeto** (ou o **Administrador**) aceitar ou reprovar, com registro de quem decidiu. O aceite encerra o Chamado como Concluído. A reprovação exige um motivo, que vira um **Item** do tipo Defeito no **Backlog**, e devolve o Chamado ao desenvolvimento.
_Avoid_: Validação, aprovação, teste de aceitação

**Avaliação**:
A nota de 1 a 5 e o comentário, ambos opcionais, que quem aceita a **Homologação** pode deixar sobre a entrega. Fica registrada na linha do tempo do **Chamado** e entra na nota média da página de Métricas. A **Reabertura** apaga a avaliação anterior.
_Avoid_: Satisfação, NPS, feedback

**Bloqueio**:
A marcação de que um **Item** espera outro Item do mesmo **Projeto** terminar. O selo "Bloqueado por I-12" aparece no Item, no **Backlog** e no **Quadro** enquanto o bloqueador não estiver Concluído nem cancelado. Bloqueios em ciclo são recusados. Mover um Item bloqueado é permitido, com aviso.
_Avoid_: Dependência, impedimento

**Chamado parado**:
Um **Chamado** que passou mais dias do que o limite do **Projeto** sem mudar de status, estando em Recebido, Aberto ou Em homologação. É só um destaque na **Triagem** e na lista de Chamados: ninguém é avisado. Os limites ficam nas Configurações do Projeto.
_Avoid_: Chamado atrasado, SLA

**Meta de atendimento**:
O tempo, em horas corridas, que o **Projeto** promete para cada **Urgência** em duas etapas: a primeira resposta (a **Triagem** ou o primeiro comentário público do Time, o que vier antes) e a entrega (a chegada a Em homologação ou Concluído). A reprovação na **Homologação** recomeça a contagem da entrega. Os Gerentes são avisados a 80% do prazo e quando ele estoura. O Time vê cada meta; o negócio vê só "dentro do prazo" ou "fora do prazo".
_Avoid_: SLA, prazo de atendimento

**Painel do gestor**:
A página que resume, para o **Administrador** (todos os Projetos) e o **Gerente** (os seus), o que pede atenção em cada **Projeto**: Chamados na **Triagem**, **Chamados parados**, **Metas de atendimento** perto do prazo e estouradas, a **Sprint** ativa com o **Progresso da sprint** e as últimas **Avaliações**. Cada número abre a lista de onde saiu.
_Avoid_: Dashboard, visão geral

**Épico**:
Um agrupamento de **Itens** de um mesmo **Projeto** em torno de um objetivo maior, numerado por Projeto (E-3). Um Item pertence a no máximo um Épico. O progresso é a soma dos pontos concluídos sobre o total; sem pontos, conta Itens; Itens cancelados ficam fora. Encerrado, não recebe Itens novos. O **Usuário de negócio** vê no **Chamado** os Épicos dos seus Itens, com o progresso.
_Avoid_: Tema, iniciativa, feature

**Importação**:
A entrada de **Chamados** ou **Itens** em lote por um arquivo CSV no formato da exportação, feita pelo **Administrador** ou pelo **Gerente** do **Projeto**. Uma prévia mostra os erros linha a linha, e a gravação só acontece com o arquivo inteiro correto. Chamados entram como Aberto, com o Solicitante achado pelo e-mail entre os **Usuários de negócio** do Projeto; Itens entram no **Backlog**. Status, datas e números do arquivo são ignorados.
_Avoid_: Carga, upload, migração

**Token de API**:
A chave pessoal que deixa outro sistema usar a API do Intervo em nome de uma pessoa, com os mesmos acessos dela. A pessoa cria e revoga os tokens em Minha conta. Na criação, escolhe se o token só lê ou também escreve, ou seja, se pode abrir Chamados e comentar. O token aparece uma única vez; o Intervo guarda só o hash. A revogação vale na hora.
_Avoid_: Chave de API, API key, credencial

**Mesclagem**:
O que um gestor faz com um **Chamado** que repete outro do mesmo **Projeto**: o duplicado é recusado com motivo automático apontando para o original, e os **Itens** não concluídos e os anexos da abertura passam para o original. Os comentários ficam no duplicado, que continua acessível. As duas linhas do tempo registram a mesclagem, e o Solicitante do duplicado passa a ser avisado das mudanças de status do original.
_Avoid_: Fusão, junção, merge

**Previsão**:
A data esperada de conclusão de um **Chamado**: o fim da **Sprint** mais distante entre as de seus **Itens**. Um chamado sem **Item** em **Sprint** não tem previsão.
_Avoid_: Prazo, data de entrega, estimativa

**Notas da Sprint**:
O resumo gravado no encerramento de uma **Sprint** com os **Chamados** que chegaram a Em homologação ou Concluído durante ela, só com número e título. Aparece no Progresso e vai por e-mail aos **Usuários de negócio** do **Projeto** quando há algo entregue.
_Avoid_: Release notes, changelog

**Progresso da sprint**:
O percentual de **Itens** concluídos de uma **Sprint**, visível ao **Usuário de negócio** junto dos **Chamados** contemplados.
_Avoid_: Burndown, andamento

### Comunicação

**Comentário público**:
Uma mensagem em um **Chamado** visível ao **Time** e aos **Usuários de negócio** do **Projeto**.
_Avoid_: Resposta, mensagem

**Comentário interno**:
Uma mensagem em um **Chamado** ou em um **Item** visível apenas ao **Time**. No Item, todo comentário é interno.
_Avoid_: Nota, observação privada

**Menção**:
A citação de uma pessoa com @username em um comentário. Notifica a pessoa citada se ela está ativa, alcança o **Projeto** e pode ver aquele comentário: um **Usuário de negócio** citado em **Comentário interno** não é notificado.
_Avoid_: Marcação

**Resumo diário**:
O e-mail diário que cada pessoa do **Time** recebe com as notificações não lidas criadas desde o resumo anterior. Sem nada novo, não é enviado. Vem ligado e pode ser desligado em Minha conta.
_Avoid_: Digest, boletim

**Integração com Git**:
O webhook por **Projeto** que recebe pull requests do GitHub e merge requests do GitLab. Uma PR que cita um **Item** da **Sprint** ativa (I-42 no título ou na descrição) leva o Item a Em revisão quando é aberta e a Concluído quando é mergeada. PRs vindas de fork são ignoradas. A mudança aparece como feita por "Integração", com a PR e o login de quem a abriu no detalhe, porque o login do provedor não prova quem é a pessoa no Intervo.
_Avoid_: Hook, automação do Git (Automação é só o catálogo de regras)

**Webhook de saída**:
Uma URL cadastrada pelo **Administrador** ou pelo **Gerente** nas Configurações do **Projeto** para que outro sistema seja avisado quando um **Chamado** é aberto ou muda de **Status do chamado**. Cada aviso vai assinado com o segredo da URL. É o contrário da **Integração com Git**, que recebe avisos.
_Avoid_: Callback, notificação externa, hook

**Entrega**:
Um evento a caminho de um **Webhook de saída**, guardado no momento em que acontece e enviado depois, com novas tentativas por cerca de 21 horas quando o outro sistema falha. Termina como Entregue ou Falhou.
_Avoid_: Disparo, envio

**Automação**:
Uma regra de um catálogo fixo que o **Administrador** ou o **Gerente** liga e ajusta nas Configurações do **Projeto**, e que o Intervo aplica sozinho de hora em hora. Não há editor de condições: regra nova é feita no código.
_Avoid_: Workflow, gatilho, regra personalizada

**Lembrete de homologação**:
O e-mail que a **Automação** Lembrar homologação manda aos **Usuários de negócio** ativos do **Projeto** quando um **Chamado** passa N dias Em homologação, para que alguém aceite ou reprove. Sai uma vez por passagem e aparece na **Linha do tempo** como feito por "Automação". Não substitui o destaque de **Chamado parado**, que é para o **Time**.
_Avoid_: Cobrança, notificação de homologação

**Comentário ao solicitante**:
Um **Comentário público** dirigido ao **Solicitante externo**, feito pelo negócio ou pelo **Time**. Ele recebe por e-mail um link direto para o comentário e responde pelo link de acompanhamento. Os demais comentários do Chamado, mesmo os públicos, não aparecem para ele.
_Avoid_: Pergunta ao cliente, mensagem externa

**Linha do tempo**:
O registro, visível ao negócio, das mudanças de **Status do chamado** e dos vínculos com **Itens**, com autor e data.
_Avoid_: Histórico, auditoria, log

**Registro de alterações**:
O registro, visível só ao **Time**, de cada campo alterado em um **Chamado**, um **Item** ou um comentário: quem mudou, quando, o valor anterior e o novo. Inclui o texto anterior de um comentário editado. Mudanças de status ficam na **Linha do tempo**, não aqui.
_Avoid_: Histórico, auditoria, log de alterações
