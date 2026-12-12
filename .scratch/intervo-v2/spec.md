# Intervo: segunda versão

Status: needs-triage

Vocabulário conforme `GLOSSARY.md`. Parte da primeira versão (`.scratch/intervo-v1/spec.md`), já entregue. Onde esta especificação contradiz a anterior, vale esta.

## Problem Statement

A primeira versão cobre o ciclo inteiro de um Chamado, mas ainda não está pronta para ficar exposta na internet nem para o uso diário sem intervenção no banco:

- O login, a redefinição de senha e o formulário público não têm limite de tentativas. Um robô pode testar senhas, disparar e-mails em massa pelo SMTP da organização e encher a fila de Chamados Recebidos.
- O Administrador convida e desativa pessoas, mas não corrige um nome ou e-mail, não muda um papel e não reativa quem voltou. Ninguém troca a própria senha estando logado.
- Um Projeto arquivado não volta, e o nome e a descrição de um Projeto não podem ser corrigidos.
- Não existe rotina de backup do banco e da pasta de anexos.

Há também lacunas menores no uso diário (Sprint planejada que não vai acontecer, comentário com erro de digitação, busca restrita a um Projeto) e oportunidades de dar mais visibilidade ao negócio e ao Time.

## Solution

Quatro fases, entregues nesta ordem, cada uma em fatias verticais com teste nos casos de uso:

1. **Segurança** (crucial): limite de tentativas e proteção anti-robô no formulário público.
2. **Administração** (crucial): gestão completa de usuários, Minha conta, edição e desarquivamento de Projeto, backup.
3. **Lacunas menores**: cancelar e renomear Sprint, editar comentário, busca global.
4. **Sugestões**: Chamado parado, modelo de abertura, menções, métricas, Notas da Sprint, resumo diário, exportação CSV, avaliação na Homologação e integração com Git.

As fases 1 e 2 devem estar concluídas antes de o sistema ser exposto à internet.

## User Stories

### Segurança

1. Como organização, quero que o login bloqueie temporariamente um e-mail ou uma origem depois de várias senhas erradas, para que ninguém descubra senhas por tentativa.
2. Como organização, quero limitar os pedidos de redefinição de senha por e-mail e por origem, para que o SMTP não seja usado para spam.
3. Como Usuário de negócio, quero que o formulário público recuse envios automatizados, para que a fila de Recebidos tenha só pedidos de pessoas reais.

### Usuários e conta

4. Como Administrador, quero editar nome, e-mail, username e papel de um usuário, para corrigir cadastros e promover pessoas.
5. Como Administrador, quero reativar um usuário desativado, para que quem voltou à organização recupere o acesso com o histórico intacto.
6. Como usuário, quero trocar minha senha informando a atual, para não depender do "esqueci a senha".
7. Como usuário, quero corrigir meu nome de exibição.

### Projetos e operação

8. Como Administrador, quero editar o nome e a descrição de um Projeto.
9. Como Administrador, quero desarquivar um Projeto, para retomá-lo sem perder nada.
10. Como responsável pelo servidor, quero um comando de backup do banco e dos anexos e um procedimento de restauração testado.

### Lacunas menores

11. Como membro do Time, quero renomear uma Sprint.
12. Como membro do Time, quero cancelar uma Sprint planejada que não vai acontecer, devolvendo os Itens dela ao Backlog.
13. Como autor de um comentário, quero corrigi-lo, e quem lê deve saber que ele foi editado.
14. Como usuário, quero achar um Chamado pelo número ou por texto em todos os Projetos a que tenho acesso.

### Sugestões

15. Como Administrador ou Gerente, quero ver destacados os Chamados parados em Recebido, Aberto ou Em homologação há mais dias do que o limite do Projeto.
16. Como Usuário de negócio, quero que o formulário de um Chamado do tipo problema me guie a descrever passos, resultado esperado e resultado obtido.
17. Como pessoa vinculada ao Projeto, quero citar alguém com @username em um comentário e que essa pessoa seja notificada.
18. Como membro do Time, quero ver a velocidade por Sprint, o burndown da Sprint ativa e o tempo de ciclo dos Chamados.
19. Como Usuário de negócio, quero receber ao fim de cada Sprint um resumo em linguagem de negócio do que foi entregue.
20. Como membro do Time, quero um resumo diário por e-mail das minhas notificações não lidas, com a opção de desligá-lo.
21. Como usuário, quero exportar em CSV a lista de Chamados filtrada, e o Time também a de Itens.
22. Como Usuário de negócio, quero avaliar a entrega ao aceitar a Homologação.
23. Como Desenvolvedor, quero que uma pull request que cita um Item mova esse Item no Quadro.

## Implementation Decisions

### Limite de tentativas

- Uma tabela de tentativas por chave (por exemplo `login:email`, `login:ip`, `redefinicao:email`, `externo:ip`) com janela deslizante. Fica no PostgreSQL, e não em memória, para sobreviver a reinício e não depender de Redis.
- A origem vem da última entrada do cabeçalho `X-Forwarded-For` somente quando `CONFIAR_NO_PROXY=true`. O Next.js não expõe o endereço da conexão: sem proxy, vale só o limite por pessoa.
- O login bloqueado responde com a mesma mensagem genérica de senha errada e não revela se o e-mail existe.
- Limites padrão: login com 5 erros em 15 minutos por pessoa (e-mail e username contam juntos) e 20 por origem; redefinição com 3 por hora por e-mail e 10 por origem; formulário público com 5 por hora por origem e 3 por hora por e-mail. Todos configuráveis por ambiente.
- Os comentários `shortcut:` em `acesso.ts`, `usuarios.ts` e `chamado-externo.ts` são removidos quando a fatia correspondente fecha.

### Anti-robô no formulário público

- Sem serviço externo de captcha, coerente com "sem integração externa" da v1: um campo isca invisível e um tempo mínimo de preenchimento, assinado no formulário, somados ao limite de tentativas.
- Envio com cara de robô (isca preenchida, carimbo ausente ou inválido, menos de 3 s ou mais de 24 h) responde como sucesso, sem gravar nada, para não ensinar o robô.
- Envio acima do limite é recusado com mensagem explícita: pode ser uma pessoa, que precisa saber que o pedido não entrou.
- O carimbo é assinado com `SEGREDO_DA_APLICACAO`, obrigatória em produção.

### Usuários

- Mudar o papel entre Time e Usuário de negócio mantém os vínculos com os Projetos. Mudar para Administrador os torna irrelevantes, mas eles não são apagados.
- O sistema não permite ficar sem nenhum Administrador ativo: rebaixar ou desativar o último é recusado.
- Trocar o e-mail encerra as sessões do usuário. Trocar a própria senha encerra todas as outras sessões dele.
- Solicitante externo continua fora da gestão de usuários. Ele só ganha conta pelo convite, como hoje.

### Backup

- `scripts/backup.sh` gera um `pg_dump` em formato custom e um tar da pasta de anexos, com data no nome, em um diretório configurável, com retenção de N cópias.
- A restauração fica documentada no README e é ensaiada uma vez contra o banco `intervo_exemplo`.
- O agendamento é do servidor (cron do host). A aplicação não agenda nada.

### Sprint cancelada

- Nova situação `cancelada` para Sprint, possível só a partir de `planejada`. Os Itens voltam ao Backlog dentro do recálculo de status (`comRecalculo`), o que pode tirar a Previsão de Chamados e gera evento na Linha do tempo.
- Continua valendo "nada é apagado": a Sprint cancelada some das listas ativas e aparece num filtro de histórico.

### Comentário editado

- Só o autor edita, e só o texto. Visibilidade (interno, público, ao solicitante) e anexos não mudam.
- Guarda `editadoEm` e mostra "editado". Não guarda o texto anterior, porque auditoria campo a campo segue fora do escopo.
- A edição não gera nova notificação nem novo e-mail.

### Busca global

- Uma caixa de busca no layout autenticado. "#123" vai direto ao Chamado de número 123 quando o resultado for único entre os Projetos acessíveis. Caso contrário, lista os resultados por Projeto.
- Busca por título e descrição com `ILIKE` respeitando o acesso: o Usuário de negócio só vê os Projetos vinculados e nenhum Comentário interno. Índice de texto completo só se o volume pedir.

### Chamado parado

- Limite em dias configurável por Projeto em Configurações (padrão: 3 dias em Recebido ou Aberto, 5 em Em homologação), contado a partir do último evento de status.
- Aparece como destaque na Triagem e na lista de Chamados. Não envia nada: é sinal visual, não SLA.

### Modelo de abertura

- Ao escolher o tipo problema, a descrição vem preenchida com um roteiro (passos, resultado esperado, resultado obtido). Não cria campos novos no banco: a v1 exclui campos personalizados.

### Menções

- `@username` em comentário gera notificação do novo tipo `mencao` para a pessoa citada, se ela pode ver aquele comentário. Citar um Usuário de negócio em Comentário interno não notifica ninguém, e a interface avisa isso.
- A interface sugere usernames das pessoas vinculadas ao Projeto enquanto se digita.

### Métricas

- Exclusivas do Time, numa aba Métricas do Projeto.
- Velocidade: soma dos pontos dos Itens concluídos de cada Sprint encerrada. O encerramento já devolve os não concluídos ao Backlog, então os Itens que ficam na Sprint são os concluídos.
- Burndown: exige saber quando cada Item foi concluído. Entra a coluna `itens.concluido_em`, preenchida ao mover para Concluído e limpa ao sair dele. Itens concluídos antes da migração ficam sem data e não entram no gráfico.
- Tempo de ciclo: de `abertoEm` até `homologadoEm`, em mediana e percentil 85, por tipo de Chamado.
- A nota média da avaliação na Homologação entra aqui quando a fatia de avaliação existir.

### Notas da Sprint

- Ao encerrar uma Sprint, gerar um resumo com os Chamados que passaram a Em homologação ou Concluído naquela Sprint, com título e número, sem jargão técnico. Itens sem Chamado não aparecem.
- A página da Sprint, já visível ao negócio, mostra o resumo. O e-mail vai aos Usuários de negócio vinculados ao Projeto.

### Resumo diário

- `scripts/resumo-diario.mts`, chamado pelo cron do host, envia a cada membro do Time um e-mail com as notificações não lidas criadas desde o último resumo. Sem nada novo, não envia.
- Preferência por usuário em Minha conta, ligada por padrão para o Time.

### Exportação CSV

- Rota de download que reaproveita o caso de uso de listagem com os mesmos filtros da tela. UTF-8 com BOM e separador `;`, para abrir certo no Excel em português.
- A exportação de Itens é só do Time e cobre o Backlog e as Sprints.

### Avaliação na Homologação

- Ao aceitar, nota opcional de 1 a 5 e comentário opcional. Fica no Chamado e aparece na Linha do tempo. Reprovar não pede nota.

### Integração com Git

- Itens não têm número hoje. A integração precisa de um identificador curto por Projeto, como já existe para Chamados e Sprints.
- Um webhook por Projeto, com segredo, recebe eventos de pull request. Uma PR aberta que cita o Item move-o para Em revisão, e uma PR mergeada move para Concluído, respeitando o recálculo de status.
- Esta fatia tem decisões em aberto (ver Further Notes) e só sai de `needs-info` depois delas.

## Testing Decisions

- Mesmo padrão da v1: cada fatia testa comportamento observável nos casos de uso, contra PostgreSQL real.
- O limite de tentativas usa o relógio do `Contexto`, para que os testes avancem o tempo sem esperar.
- O backup é verificado por um ensaio de restauração documentado, não por teste automatizado.
- Um percurso de ponta a ponta novo cobre a gestão de usuários: editar, rebaixar, desativar e reativar.

## Out of Scope

Continua valendo a lista da v1, com três exceções que esta versão traz para dentro: métricas (velocidade, burndown e tempo de ciclo), integração com GitHub/GitLab e notificações por e-mail para o Time (apenas o resumo diário).

Também fica fora:

- Captcha de terceiros.
- Autenticação em dois fatores.
- Histórico de versões de comentário.
- Busca de texto completo com ranking.
- Exportação em formatos além de CSV.

## Further Notes

Decisões em aberto, a resolver antes da fatia indicada:

- **Ticket 07 (cancelar Sprint):** uma situação nova `cancelada` ou exclusão lógica com `canceladaEm`? A especificação assume a situação nova.
- **Ticket 18 (integração com Git):** GitHub, GitLab ou os dois? Formato da citação na PR (por exemplo `INT-42`)? A numeração dos Itens deve aparecer também na interface?
- **Ticket 15 (resumo diário):** horário de envio e se o Gerente também recebe.
- Termos novos para o `GLOSSARY.md`: Sprint cancelada, Menção, Chamado parado, Notas da Sprint e Avaliação. Cada fatia atualiza o glossário quando introduz o termo.
