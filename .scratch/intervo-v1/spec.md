# Intervo: primeira versão

Status: ready-for-agent

Vocabulário conforme `GLOSSARY.md`. Decisão de status calculado conforme `docs/adr/0001-status-do-chamado-calculado-dos-itens.md`.

## Problem Statement

A área de negócio pede correções e funcionalidades para os projetos de software, mas não tem um lugar próprio para registrar esses pedidos nem para saber em que pé estão. As ferramentas ágeis existentes foram feitas para o time técnico: expõem quadros, tarefas e jargão que o negócio não entende, e não respondem à pergunta que ele de fato faz, "quando o meu pedido fica pronto?".

Do lado do time, manter o negócio informado é trabalho manual: alguém precisa lembrar de atualizar a situação de cada pedido, e quando esquece, o negócio perde a confiança na informação e volta a perguntar por mensagem.

## Solution

Um sistema web único com duas visões sobre os mesmos dados.

O **Usuário de negócio** abre **Chamados** em linguagem de negócio, conversa com o **Time** por comentários e acompanha cada chamado: situação atual, **Previsão** e **Linha do tempo**. Também vê as **Sprints** do projeto, com o **Progresso da sprint** e os chamados contemplados.

O **Time** faz a **Triagem** dos chamados, quebra cada um em **Itens** técnicos, ordena o **Backlog**, planeja **Sprints** e trabalha no **Quadro**.

A ligação entre as duas visões é automática: a situação e a previsão do chamado são calculadas a partir dos itens vinculados. O negócio vê sempre o que o time está de fato fazendo, sem que ninguém precise atualizar o chamado.

## User Stories

### Acesso e usuários

1. Como Administrador, quero convidar uma pessoa por e-mail definindo seu papel, para que só entre no sistema quem eu autorizei.
2. Como Administrador, quero vincular Desenvolvedores e Usuários de negócio a Projetos específicos, para que cada um enxergue apenas o que lhe diz respeito.
3. Como Administrador, quero desativar um usuário, para que quem saiu da organização perca o acesso sem que seu histórico desapareça.
4. Como pessoa convidada, quero definir minha senha a partir do link do convite, para que eu possa entrar no sistema.
5. Como usuário, quero entrar com e-mail e senha, para que eu acesse o sistema.
6. Como usuário, quero redefinir minha senha por e-mail, para que eu recupere o acesso quando esquecê-la.
7. Como usuário, quero ver apenas os Projetos aos quais estou vinculado, para que eu não me perca em informações de outros projetos.
8. Como Administrador, quero ver todos os Projetos, para que eu gerencie a organização inteira.

### Projetos

9. Como Administrador, quero criar um Projeto com nome e descrição, para que ele passe a ter seus próprios Chamados, Backlog e Sprints.
10. Como Administrador, quero arquivar um Projeto, para que ele saia das listas ativas sem perder o histórico.
11. Como Usuário de negócio vinculado a mais de um Projeto, quero alternar entre eles, para que eu acompanhe cada um separadamente.

### Abertura de chamado

12. Como Usuário de negócio, quero abrir um Chamado com título e descrição, para que meu pedido fique registrado.
13. Como Usuário de negócio, quero indicar se o Chamado é um problema ou uma funcionalidade, para que o Time entenda a natureza do pedido.
14. Como Usuário de negócio, quero informar a Urgência do Chamado, para que o Time saiba o quanto aquilo me pressiona.
15. Como Usuário de negócio, quero anexar imagens e documentos ao Chamado, para que eu mostre o problema em vez de descrevê-lo.
16. Como Solicitante, quero editar título, descrição e Urgência enquanto o Chamado está Aberto, para que eu corrija enganos antes da Triagem.
17. Como Solicitante, quero ser impedido de editar o Chamado depois da Triagem, para que o escopo combinado não mude em silêncio.
18. Como Usuário de negócio, quero ver todos os Chamados do Projeto, e não só os meus, para que eu não abra um pedido duplicado.
19. Como Usuário de negócio, quero filtrar os Chamados por situação e por tipo, para que eu encontre rápido o que procuro.
20. Como Usuário de negócio, quero buscar Chamados por texto, para que eu verifique se alguém já pediu a mesma coisa.

### Triagem

21. Como Administrador, quero ver a fila de Chamados Abertos de todos os Projetos, para que nenhum pedido fique sem resposta.
22. Como Administrador, quero aceitar um Chamado, para que ele passe a Em análise e possa receber Itens.
23. Como Administrador, quero recusar um Chamado informando um motivo obrigatório, para que o Solicitante entenda por que não será atendido.
24. Como Administrador, quero recusar um Chamado duplicado apontando para o Chamado original, para que o Solicitante acompanhe o pedido certo.
25. Como Administrador, quero pedir mais informações ao Solicitante por Comentário público, para que eu decida a Triagem com base em fatos.
26. Como Solicitante, quero ver o motivo da Recusa, para que eu saiba o que aconteceu com meu pedido.
27. Como Administrador, quero reabrir um Chamado Concluído ou Recusado, para que ele volte a Em análise quando a decisão anterior se mostrar errada.
28. Como Desenvolvedor, quero ser impedido de fazer Triagem, para que a decisão sobre o que entra fique com uma pessoa só.

### Comentários

29. Como Usuário de negócio, quero comentar em qualquer Chamado do Projeto, para que eu acrescente contexto ou tire dúvidas.
30. Como membro do Time, quero responder ao negócio com um Comentário público, para que a conversa fique registrada no Chamado.
31. Como membro do Time, quero escrever um Comentário interno, para que eu discuta o Chamado com o Time sem expor a conversa ao negócio.
32. Como Usuário de negócio, quero nunca ver Comentários internos, nem sinal de que existem, para que a visão do negócio fique limpa.
33. Como membro do Time, quero que o Comentário público seja o padrão e o interno precise ser marcado, para que eu não deixe o negócio sem resposta por engano.
34. Como usuário, quero anexar arquivos a um comentário, para que eu complemente o Chamado depois de aberto.

### Itens e backlog

35. Como membro do Time, quero criar um Item vinculado a um Chamado, para que o pedido do negócio vire trabalho técnico.
36. Como membro do Time, quero criar vários Itens para um mesmo Chamado, para que eu divida um pedido grande em partes entregáveis.
37. Como membro do Time, quero criar um Item sem Chamado, para que dívida técnica e trabalho interno também entrem no planejamento.
38. Como membro do Time, quero definir o Tipo de item (história, defeito ou tarefa técnica), para que o trabalho fique classificado.
39. Como membro do Time, quero atribuir um responsável ao Item, para que fique claro quem está cuidando dele.
40. Como membro do Time, quero registrar uma estimativa opcional em pontos, para que eu tenha noção do tamanho do Item.
41. Como membro do Time, quero ser impedido de vincular um Item a mais de um Chamado, para que a situação de cada Chamado seja inequívoca.
42. Como Administrador, quero reordenar o Backlog, para que o Time saiba o que vem primeiro.
43. Como membro do Time, quero ver no Item o Chamado de origem, com sua Urgência, para que eu entenda o contexto de negócio do trabalho.
44. Como membro do Time, quero cancelar ou arquivar um Item em vez de apagá-lo, para que o histórico do Chamado permaneça íntegro.

### Sprints e quadro

45. Como membro do Time, quero criar uma Sprint com nome e datas de início e fim, para que eu planeje o próximo período de trabalho.
46. Como membro do Time, quero mover Itens do Backlog para uma Sprint e de volta, para que eu monte o planejamento.
47. Como membro do Time, quero iniciar uma Sprint, para que ela se torne a Sprint ativa do Projeto.
48. Como membro do Time, quero ser impedido de iniciar uma Sprint enquanto outra está ativa no mesmo Projeto, para que haja um único foco por vez.
49. Como membro do Time, quero encerrar a Sprint ativa, para que os Itens não concluídos voltem ao Backlog automaticamente.
50. Como membro do Time, quero ver o Quadro da Sprint ativa com as colunas A fazer, Em andamento, Em revisão e Concluído, para que eu acompanhe o trabalho.
51. Como membro do Time, quero mover um Item entre as colunas do Quadro, para que o Status do item reflita a realidade.
52. Como membro do Time, quero filtrar o Quadro por responsável, para que eu veja só o meu trabalho.
53. Como Usuário de negócio, quero não ter acesso ao Quadro, para que eu não seja exposto ao detalhe técnico.

### Acompanhamento pelo negócio

54. Como Usuário de negócio, quero ver o Status do chamado, para que eu saiba em que pé está meu pedido.
55. Como Usuário de negócio, quero que o Chamado passe a Planejado quando algum Item dele entra em uma Sprint, para que eu saiba que foi programado.
56. Como Usuário de negócio, quero que o Chamado passe a Em desenvolvimento quando algum Item dele sai de A fazer, para que eu saiba que o trabalho começou.
57. Como Usuário de negócio, quero que o Chamado passe a Concluído quando todos os Itens dele terminam, para que eu saiba que foi entregue.
58. Como Usuário de negócio, quero que o Chamado volte a Em análise quando todos os seus Itens saem da Sprint, para que eu não confie em um planejamento que deixou de existir.
59. Como Usuário de negócio, quero ver a Previsão do Chamado, para que eu planeje meu trabalho em torno da entrega.
60. Como Usuário de negócio, quero ver "sem previsão" quando nenhum Item do Chamado está em Sprint, para que eu não receba uma data inventada.
61. Como Usuário de negócio, quero ver no Chamado os Itens vinculados, com título, Status do item e Sprint, para que eu entenda de onde vem a situação do meu pedido.
62. Como Usuário de negócio, quero ver a Linha do tempo do Chamado, com quem mudou o quê e quando, para que eu acompanhe a evolução.
63. Como Usuário de negócio, quero ver a Sprint ativa do Projeto com datas e Progresso da sprint, para que eu saiba como anda o período atual.
64. Como Usuário de negócio, quero ver quais Chamados do Projeto estão contemplados em uma Sprint, para que eu saiba o que esperar dela.
65. Como Usuário de negócio, quero ver as Sprints anteriores, para que eu consulte o que foi entregue em cada uma.
66. Como Usuário de negócio, quero que Itens sem Chamado contem no Progresso da sprint sem aparecer em detalhe, para que o percentual seja honesto sem expor trabalho interno.
67. Como Administrador, quero ser impedido de editar manualmente o Status do chamado de Planejado em diante, para que o portal nunca divirja do trabalho real.

### Notificações

68. Como Solicitante, quero receber um e-mail quando o Status do meu Chamado muda, para que eu não precise entrar no sistema para saber.
69. Como Solicitante, quero receber um e-mail quando alguém publica um Comentário público no meu Chamado, para que eu responda a pedidos de informação.
70. Como Solicitante, quero nunca receber e-mail sobre Comentários internos, para que a conversa do Time não vaze.
71. Como Solicitante, quero que o e-mail traga um link direto para o Chamado, para que eu chegue a ele em um clique.

## Implementation Decisions

### Arquitetura

- Aplicação web única, responsiva, em TypeScript de ponta a ponta com Next.js e PostgreSQL, implantada em um servidor próprio. Uma base de código, uma implantação.
- Interface somente em português do Brasil, sem camada de internacionalização.
- Uma única organização. Não há conceito de inquilino no modelo de dados.
- A regra de negócio vive em uma camada de casos de uso, independente do Next.js. Páginas e ações de servidor apenas autenticam, chamam um caso de uso e apresentam o resultado. Essa camada é a costura única de teste (ver Testing Decisions).
- Todo caso de uso recebe o usuário que age e decide a autorização ali dentro, não na interface. A interface esconde o que o usuário não pode fazer, mas quem garante é o caso de uso.

### Módulos

- **Identidade e acesso**: usuários, convites, sessão, papéis e vínculo a Projetos. Responde a duas perguntas para os demais módulos: quem é este usuário, e o que ele pode fazer neste Projeto.
- **Chamados**: abertura, edição enquanto Aberto, Triagem, Recusa, Reabertura, comentários, anexos e Linha do tempo.
- **Planejamento**: Itens, Backlog e sua Ordem, Sprints e Quadro.
- **Derivação de status**: função pura que recebe a situação manual do Chamado e a situação de seus Itens e devolve o Status do chamado e a Previsão. É o módulo mais profundo do sistema: interface mínima, regra concentrada. Chamados e Planejamento dependem dele; ele não depende de ninguém.
- **Notificações**: reage a mudanças de Status do chamado e a Comentários públicos e envia e-mail ao Solicitante.
- **Armazenamento de anexos** e **envio de e-mail** ficam atrás de interfaces estreitas, com implementação em disco local e em SMTP configurável.

### Papéis e autorização

- Três papéis fixos, um por pessoa no sistema inteiro: Administrador, Desenvolvedor e Usuário de negócio. Não há permissões configuráveis.
- Administrador tem alcance global. Desenvolvedor e Usuário de negócio só alcançam os Projetos aos quais estão vinculados.
- Somente o Administrador faz Triagem, Recusa, Reabertura, reordena o Backlog e gerencia usuários e Projetos.
- Desenvolvedor cria e move Itens e Sprints dos seus Projetos.
- Usuário de negócio abre Chamados, comenta publicamente e lê. Não acessa o Quadro, o Backlog, Comentários internos nem o detalhe de Itens sem Chamado.
- Usuários entram apenas por convite do Administrador. Não há cadastro aberto nem login social.

### Modelo de dados

- Projeto tem muitos Chamados, muitos Itens e muitas Sprints.
- Chamado pertence a um Projeto e a um Solicitante. Campos fixos: título, descrição, tipo (problema ou funcionalidade), Urgência (Baixa, Média, Alta). Sem campos personalizados.
- Item pertence a um Projeto e, opcionalmente, a um Chamado e a uma Sprint. Tem tipo (história, defeito, tarefa técnica), responsável opcional, estimativa opcional em pontos, Status do item e Ordem. Nível único: não há épico nem subtarefa.
- Um Item sem Sprint está no Backlog. Não existe entidade separada para o Backlog.
- Sprint pertence a um Projeto, tem nome, início, fim e situação (planejada, ativa, encerrada). O banco garante no máximo uma Sprint ativa por Projeto.
- Comentário pertence a um Chamado, tem autor e visibilidade (público ou interno).
- Anexo pertence a um Chamado ou a um Comentário.
- Evento de Linha do tempo pertence a um Chamado e registra autor, data e o que mudou (status ou vínculo com Item).
- Nada é apagado fisicamente. Chamados são recusados, Itens são cancelados ou arquivados, Projetos são arquivados, usuários são desativados.

### Status do chamado

- O Chamado guarda apenas a parte manual da situação: Aberto, Em análise ou Recusado. Planejado, Em desenvolvimento e Concluído não são gravados como escolha de alguém; resultam da derivação.
- Regras, aplicadas a um Chamado em Em análise, na ordem: Concluído se tem ao menos um Item e todos os Itens não cancelados estão concluídos; Em desenvolvimento se algum Item saiu de A fazer; Planejado se algum Item está em uma Sprint; caso contrário, Em análise.
- Itens cancelados ou arquivados são ignorados na derivação.
- A derivação vale nos dois sentidos: retirar todos os Itens da Sprint devolve o Chamado a Em análise.
- A Previsão é a data de fim da Sprint mais distante entre as dos Itens não concluídos e não cancelados. Sem Item em Sprint, não há Previsão.
- Encerrar uma Sprint devolve os Itens não concluídos ao Backlog, o que pode rebaixar o Status de Chamados e remover Previsões.
- Reabertura devolve a parte manual a Em análise. Se os Itens antigos continuam todos concluídos, o Administrador precisa criar um novo Item ou reabrir um existente para que o Chamado não volte imediatamente a Concluído. O caso de uso de Reabertura exige essa ação.
- Toda mudança no resultado da derivação gera um evento na Linha do tempo e dispara a notificação. A comparação entre o resultado anterior e o novo acontece dentro da mesma transação que alterou o Item ou a Sprint.

### Triagem

- Aceitar leva de Aberto a Em análise.
- Recusar exige motivo, que é visível ao negócio. Opcionalmente aponta para outro Chamado, no caso de duplicado.
- Pedir mais informações não é uma situação própria: é um Comentário público, e o Chamado permanece Aberto.
- O Solicitante edita título, descrição e Urgência somente enquanto o Chamado está Aberto.

### Quadro

- Colunas fixas e iguais em todos os Projetos: A fazer, Em andamento, Em revisão, Concluído.
- Mostra apenas os Itens da Sprint ativa.

### Notificações

- Apenas e-mail, por SMTP configurável. Não há notificações dentro do sistema.
- Destinatário: o Solicitante do Chamado. Gatilhos: mudança de Status do chamado e novo Comentário público de outra pessoa.
- Comentários internos nunca geram e-mail.
- Falha de envio não desfaz a operação que a originou; fica registrada para diagnóstico.

### Anexos

- Gravados no disco do servidor, fora da pasta pública. O download passa pela aplicação, que verifica o vínculo do usuário ao Projeto antes de entregar o arquivo.
- Tipos aceitos e tamanho máximo são limitados por configuração e validados no servidor.

## Testing Decisions

- Um bom teste exercita comportamento observável por quem usa o sistema: "dado este usuário e este estado, ao executar esta ação, o resultado é este e o estado visível passa a ser aquele". Não verifica chamadas internas, estrutura de tabelas nem ordem de funções.
- **Costura principal: a camada de casos de uso.** Os testes chamam os casos de uso com um usuário e um banco PostgreSQL real de teste, e conferem o resultado por meio de outros casos de uso de leitura. Cobre regra de negócio, autorização e persistência de uma vez. É a única costura de integração; não se testam repositórios nem tabelas isoladamente.
- **Costura secundária: a função de derivação de status.** Por ser pura, é testada diretamente com uma tabela de casos que cobre todas as combinações relevantes de situação manual, Itens e Sprints, incluindo Itens cancelados, Chamado sem Itens e a volta ao Backlog.
- Envio de e-mail e armazenamento de anexos são substituídos por implementações em memória nos testes, por meio das interfaces estreitas. Os testes conferem o que foi enviado e a quem.
- Autorização é testada na costura principal para cada caso de uso sensível: o papel errado e o Projeto errado devem ser recusados. Em especial, nenhum caso de uso de leitura pode devolver Comentário interno, Quadro ou detalhe de Item sem Chamado a um Usuário de negócio.
- A interface não recebe testes unitários. Um conjunto pequeno de testes de ponta a ponta no navegador cobre os dois percursos centrais: o negócio abre um Chamado e o acompanha até Concluído; o Time faz a Triagem, cria Itens, planeja e encerra uma Sprint.
- Não há arte prévia no repositório: é um projeto novo. Os primeiros testes da costura principal definem o padrão para os seguintes.

## Out of Scope

- Atendimento a várias organizações (multi-tenant).
- Kanban contínuo, sem Sprints.
- SLA, filas de atendimento e categorias configuráveis.
- Campos personalizados e permissões configuráveis.
- Colunas do Quadro configuráveis por Projeto.
- Aceite ou homologação da entrega pelo negócio.
- Hierarquia de Itens (épicos e subtarefas).
- Métricas e relatórios: burndown, velocidade, tempo de ciclo.
- Integração com GitHub, GitLab ou qualquer outro sistema externo.
- Notificações dentro do sistema e notificações para o Time.
- Aplicativo móvel.
- Login social e cadastro aberto.
- Internacionalização.
- Armazenamento de anexos em serviço externo.
- Auditoria campo a campo.
- Exclusão física de qualquer registro.
- Importação de dados de planilhas ou de outras ferramentas.

## Further Notes

- Decisões ainda abertas, a resolver no início da implementação: biblioteca de acesso ao banco, biblioteca de autenticação e ferramenta de testes de ponta a ponta. Nenhuma delas altera o comportamento descrito aqui.
- Não foram levantados o volume esperado de usuários e Chamados nem os requisitos de backup do servidor. O desenho supõe uso interno de pequena escala (até cerca de 10 pessoas no Time).
- Dois pontos desta especificação vão além do que foi perguntado na entrevista e merecem confirmação: Itens cancelados são ignorados na derivação de status, e a Reabertura de um Chamado Concluído exige criar ou reabrir um Item.
- Ordem sugerida de construção, em fatias verticais: identidade e Projetos; abertura e Triagem de Chamados com comentários; Itens e Backlog com a derivação de status; Sprints e Quadro; visão de Sprint do negócio; notificações; anexos.
