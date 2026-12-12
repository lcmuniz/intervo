# Intervo: terceira versão

Status: needs-triage

Vocabulário conforme `GLOSSARY.md`. Parte da segunda versão (`.scratch/intervo-v2/spec.md`), já entregue. Onde esta especificação contradiz as anteriores, vale esta.

## Problem Statement

A segunda versão deixou o Intervo pronto para o uso diário, mas quem coordena vários Projetos ainda trabalha às cegas em alguns pontos:

- Não se sabe quem mudou um título, uma Urgência ou um responsável, nem o que dizia um comentário antes de ser editado. A Linha do tempo registra só status e vínculos.
- O Chamado parado é um destaque sem prazo combinado nem aviso. Ninguém sabe se um Chamado de Urgência Alta está dentro do esperado.
- O Gerente olha Projeto por Projeto para descobrir o que está parado, o que espera Triagem e como vão as Sprints.
- Trabalhos grandes viram dezenas de Itens soltos no Backlog, sem agrupamento e sem ordem de dependência.
- Chamados duplicados só podem ser recusados. O que estava no duplicado (Itens, anexos, conversa) fica para trás.
- Quem adota o Intervo vindo de outra ferramenta digita tudo de novo.

Há também lacunas de plataforma: os papéis mais poderosos entram só com senha, os anexos ficam presos ao disco do servidor, a busca não ordena por relevância e não existe forma de outro sistema conversar com o Intervo.

## Solution

Quatro fases, entregues nesta ordem, cada uma em fatias verticais com teste nos casos de uso:

1. **Rastreabilidade e segurança**: Registro de alterações e verificação em duas etapas para Administrador e Gerente.
2. **Gestão**: Metas de atendimento por Urgência, com aviso, e o Painel do gestor.
3. **Organização do trabalho**: Épicos, dependência entre Itens, mesclar Chamados duplicados e importação por CSV.
4. **Plataforma**: busca de texto completo com ranking, anexos em armazenamento compatível com S3 e API com tokens.

O Painel do gestor depende das Metas de atendimento. As demais fatias são independentes entre si.

## User Stories

### Rastreabilidade e segurança

1. Como membro do Time, quero ver quem alterou cada campo de um Chamado ou Item, quando e qual era o valor anterior, para entender como ele chegou ao estado atual.
2. Como membro do Time, quero ver o texto anterior de um comentário editado.
3. Como Administrador ou Gerente, quero proteger meu login com um código de aplicativo autenticador, para que uma senha vazada não baste para entrar.
4. Como Administrador, quero redefinir a verificação em duas etapas de quem perdeu o celular.

### Gestão

5. Como Gerente, quero definir por Projeto quantas horas cada Urgência tem até a primeira resposta e até a entrega.
6. Como Gerente, quero ser avisado quando um Chamado estiver perto de estourar a meta e quando estourar.
7. Como Usuário de negócio, quero ver se o meu Chamado está dentro do prazo combinado.
8. Como Gerente, quero um painel com todos os meus Projetos: Chamados parados, Triagem pendente, metas estouradas, Sprints ativas e avaliações recentes da Homologação.

### Organização do trabalho

9. Como membro do Time, quero agrupar Itens em um Épico e ver o progresso dele.
10. Como Usuário de negócio, quero ver o progresso dos Épicos que atendem meus Chamados.
11. Como membro do Time, quero marcar que um Item está bloqueado por outro e ver isso no Backlog e no Quadro.
12. Como Gerente, quero mesclar um Chamado duplicado no original, levando Itens e anexos, e que o Solicitante do duplicado acompanhe o original.
13. Como Administrador, quero importar Chamados e Itens de uma planilha CSV, vendo os erros linha a linha antes de gravar.

### Plataforma

14. Como usuário, quero que a busca encontre palavras flexionadas e sem acento e mostre primeiro os resultados mais relevantes.
15. Como responsável pelo servidor, quero guardar os anexos em um armazenamento compatível com S3, para não depender do disco do servidor.
16. Como desenvolvedor de outro sistema, quero abrir e consultar Chamados por uma API autenticada por token.
17. Como usuário, quero criar e revogar meus tokens de API em Minha conta.

## Implementation Decisions

### Registro de alterações

- Tabela nova `alteracoes` (entidade, id da entidade, campo, valor anterior, valor novo, autor, instante). Uma linha por campo alterado.
- Cobre Chamado (título, descrição, tipo, Urgência), Item (título, descrição, tipo, pontos, responsável, Sprint, Épico) e comentário (texto). Status continua na Linha do tempo, sem duplicar.
- Gravado dentro dos casos de uso de edição, na mesma transação, por um auxiliar único que compara o antes e o depois. Nada de gatilho no banco: o autor vem do `ator`.
- Visível só ao Time, em uma aba "Alterações" no Chamado e no Item. A Linha do tempo do negócio não muda.
- A edição de comentário passa a guardar o texto anterior. Isso revoga a decisão da v2 de não guardar versões.

### Verificação em duas etapas

- TOTP (RFC 6238) com aplicativo autenticador. Sem SMS nem e-mail.
- O segredo fica cifrado no banco com uma chave do ambiente. Na ativação saem dez códigos de recuperação, guardados como hash e de uso único.
- O login com senha certa abre uma etapa intermediária. A sessão só nasce depois do código. Os códigos errados passam pelo limite de tentativas existente (`reservarTentativas`).
- Obrigatória para Administrador e Gerente: sem ela ativa, o login leva direto à ativação. Opcional para os demais papéis.
- O Administrador pode redefinir a verificação de outra pessoa, que é avisada por e-mail e precisa ativá-la de novo no próximo login.

### Metas de atendimento

- Por Projeto e por Urgência, duas metas em horas: até a primeira resposta e até a entrega. Contam horas corridas. Padrões: Alta 4h / 72h, Média 24h / 240h, Baixa 72h / 720h. Ficam em Configurações, ao lado dos limites de Chamado parado, que continuam existindo.
- A primeira resposta é o primeiro Comentário público do Time ou a primeira saída de Recebido/Aberto, o que vier antes. A entrega é a chegada a Em homologação.
- A contagem para enquanto o Chamado está Em homologação e reinicia a parte de entrega na reprovação. Recusado e Cancelado encerram a contagem.
- Dois tipos novos em `tipoDeNotificacao`: `meta_perto` (80% do tempo) e `meta_estourada`. Vão aos Gerentes do Projeto e entram no Resumo diário.
- O aviso sai de um comando agendado, no molde de `pnpm resumo-diario`, com marcador para não repetir.
- O Usuário de negócio vê no Chamado "dentro do prazo" ou "fora do prazo", sem as horas.

### Painel do gestor

- Rota nova `/painel`, visível a Administrador (todos os Projetos) e Gerente (Projetos vinculados).
- Blocos densos por Projeto: Chamados parados, Triagem pendente, metas perto e estouradas, Sprint ativa com progresso e as últimas avaliações da Homologação. Cada número leva à lista já filtrada.
- Lê os casos de uso existentes (`listarChamados` com filtros, Triagem, Progresso da sprint). Não cria tabela.

### Épicos

- Entidade nova por Projeto, com número próprio (E-3), título, descrição e situação (aberto ou encerrado). Um Item pertence a no máximo um Épico.
- O progresso é a soma de pontos concluídos sobre o total. Sem pontos, conta Itens.
- O Backlog ganha filtro e agrupamento por Épico. O Chamado mostra os Épicos dos seus Itens ao negócio.

### Dependência entre Itens

- Tabela `bloqueios (item, bloqueadoPor)`, só entre Itens do mesmo Projeto. O caso de uso recusa ciclos.
- O Item mostra "bloqueado por I-12" enquanto o bloqueador não estiver Concluído ou cancelado. O selo aparece no Backlog e no Quadro.
- Mover um Item bloqueado para Em andamento é permitido, com aviso.

### Mesclar Chamados

- Estende a recusa por duplicado que já existe (`duplicadoDeId`). Mesclar recusa o duplicado com motivo automático e move para o original os Itens não concluídos e os anexos.
- Os comentários ficam no duplicado, que segue acessível pelo link. O original ganha um evento na Linha do tempo citando o duplicado.
- O Solicitante do duplicado passa a receber as notificações de status do original.

### Importação por CSV

- Administrador e Gerente do Projeto. Mesmo formato da exportação (UTF-8, `;`), reaproveitando `src/servidor/csv.ts`.
- Dois passos: prévia com os erros por linha, depois gravação em uma transação. Tudo ou nada.
- Chamados entram como Aberto, com o Solicitante achado pelo e-mail. Itens entram no Backlog. Linha com e-mail desconhecido é erro, nunca convite automático.

### Busca de texto completo

- Coluna `tsvector` gerada em `chamados` e `itens`, com configuração `portuguese` e `unaccent`, e índice GIN. A ordenação usa `ts_rank`.
- "#123" e "I-42" continuam indo direto ao registro. As regras de acesso de `buscarChamados` não mudam: o negócio não vê Comentário interno nem Item.
- Revoga a decisão da v2 de buscar só com `ILIKE`.

### Anexos em S3

- Novo adaptador da interface `Armazenamento` existente, escolhido pela variável de ambiente. O adaptador em disco continua sendo o padrão.
- Os anexos continuam saindo pela rota que confere o acesso. Nada de URL pública nem assinada exposta.
- Um comando copia os anexos do disco para o bucket. O procedimento de backup ganha a variante com bucket.

### API com tokens

- Tokens pessoais em Minha conta, de leitura ou de leitura e escrita. Guardados como hash e mostrados uma única vez, com prefixo `intervo_`. O token age com os acessos de quem o criou.
- Rotas em `/api/v1`: listar e ver Chamados, abrir Chamado, comentar, listar Itens. Reaproveitam os casos de uso com o `ator` do token.
- Limite de requisições por token via `reservarTentativas`. Revogar é imediato.

## Testing Decisions

- Mesmo padrão das versões anteriores: cada fatia testa comportamento observável nos casos de uso, contra PostgreSQL real.
- As Metas de atendimento usam `avancarHoras` do contexto de teste. O comando de aviso é testado como o Resumo diário, incluindo a corrida entre duas execuções.
- O TOTP é testado com o relógio do `Contexto`. Um percurso de ponta a ponta cobre ativar, entrar com código e entrar com código de recuperação.
- O adaptador S3 é testado contra um MinIO local quando disponível, e o resto da suíte segue usando o armazenamento em memória.
- A importação tem testes da prévia (erros por linha) e da atomicidade.
- A API tem testes de rota para token válido, revogado, sem acesso ao Projeto e acima do limite.

## Out of Scope

Continua valendo a lista das versões anteriores, com as exceções que esta versão traz para dentro: autenticação em dois fatores, histórico de versões de comentário e busca de texto completo com ranking.

Também fica fora:

- Vários clientes isolados na mesma instalação (multi-tenant).
- Aplicativo móvel.
- Tradução da interface.
- Campos e colunas configuráveis por Projeto.
- Login com Google, Microsoft ou outros provedores.
- Kanban sem Sprints.
- Webhooks de saída e OAuth para a API.

## Further Notes

Decisões tomadas no planejamento (12/12/2026):

- **Ticket 01 (Registro de alterações):** só o Time vê.
- **Ticket 02 (duas etapas):** obrigatória para Administrador e Gerente, que ativam no próximo login; opcional para os demais papéis em Minha conta.
- **Ticket 03 (Metas de atendimento):** horas corridas. Padrões por Urgência (primeira resposta / entrega): Alta 4h / 72h, Média 24h / 240h, Baixa 72h / 720h, editáveis por Projeto. Os avisos vão só aos Gerentes do Projeto; o Administrador acompanha pelo Painel do gestor.
- **Ticket 05 (Épicos):** o Épico pertence a um único Projeto.
- **Ticket 07 (mesclar):** os comentários ficam no duplicado; o original ganha um evento com link para ele.
- **Ticket 08 (importação):** os Chamados entram sempre como Aberto, sem status nem datas de origem.
- **Ticket 11 (API):** só tokens pessoais. Na criação escolhe-se leitura ou leitura e escrita.

- Termos novos para o `GLOSSARY.md`: Registro de alterações, Verificação em duas etapas, Meta de atendimento, Painel do gestor, Épico, Bloqueio, Mesclagem e Token de API. "Meta de atendimento" foi escolhido porque o glossário evita "SLA" e "Prazo". Cada fatia atualiza o glossário quando introduz o termo.
