# API do Intervo (v1)

A API serve para outro sistema, ou um agente de IA, trabalhar no Intervo em nome de uma pessoa, com o que o papel dela permite na tela. Cada pessoa cria os próprios tokens em **Minha conta → Tokens de API** e escolhe, na criação, se o token só lê ou também escreve. O token age com os acessos de quem o criou: vê os mesmos Projetos e Chamados e faz o que essa pessoa faria na tela. O token aparece uma única vez. Revogar vale na hora.

## Autenticação

Toda requisição leva o token no cabeçalho `Authorization`:

```bash
curl -H "Authorization: Bearer intervo_..." https://intervo.exemplo/api/v1/projetos
```

Respostas e corpos são JSON. Datas vêm em ISO 8601 (UTC).

| Status | Quando |
|---|---|
| 401 | Token ausente, inválido, revogado, ou a pessoa foi desativada |
| 403 | Rota de escrita com token só de leitura |
| 404 | O registro não existe ou a pessoa não tem acesso a ele (a API não distingue os dois casos), ou a rota não existe |
| 405 | O caminho existe, mas não aceita o método; o cabeçalho `Allow` lista os aceitos |
| 422 | Dados recusados, com a mensagem em `{"erro": "..."}` |
| 429 | Limite de requisições do token (120 por minuto, ajustável por `LIMITE_API_POR_TOKEN`); veja `Retry-After` |

## Rotas

Toda rota que não é `GET` exige token de escrita.

Ações respondem 200 com `{}`; criações respondem 201 com `{id}`. Corpos de `PATCH` só precisam dos campos que mudam.

### Conta e Projetos

| Método e caminho | Escopo | O que faz |
|---|---|---|
| `GET /api/v1/eu` | leitura | Quem é o dono do token: `{id, nome, email, papel, escrita}` |
| `GET /api/v1/projetos` | leitura | Projetos ativos que a pessoa alcança: `[{id, nome}]` |
| `GET /api/v1/projetos/{projetoId}/pessoas-mencionaveis` | leitura | Quem pode ser citado com `@username` nos comentários do Projeto: `[{username, nome, negocio}]` |
| `GET /api/v1/busca` | leitura | Busca como a da tela, por `q` (texto, `#123` ou `I-42`): `{chamados, itens}`. Itens só para o Time |

### Chamados

| Método e caminho | Escopo | O que faz |
|---|---|---|
| `GET /api/v1/projetos/{projetoId}/chamados` | leitura | Chamados do Projeto, do mais novo ao mais antigo. Filtros opcionais: `status` (vários separados por vírgula, como `aberto,em_analise`), `tipo` (`problema` ou `funcionalidade`) e `busca` |
| `POST /api/v1/projetos/{projetoId}/chamados` | escrita | Abre um Chamado, com anexos opcionais (veja Anexos no envio). Corpo: `{titulo, descricao, tipo, urgencia}`, com `urgencia` `baixa`, `media` ou `alta`. Só Usuário de negócio abre Chamados. Responde 201 com `{id, numero}` |
| `GET /api/v1/chamados/{chamadoId}` | leitura | Um Chamado, com status, previsão, os Itens vinculados, a `linhaDoTempo` e os `anexos` da abertura |
| `PATCH /api/v1/chamados/{chamadoId}` | escrita | Edita. Corpo: `{titulo?, descricao?, urgencia?}`. Só o Solicitante |
| `POST /api/v1/chamados/{chamadoId}/cancelar` | escrita | Cancela. Corpo: `{motivo}` |
| `POST /api/v1/chamados/{chamadoId}/homologacao/aceitar` | escrita | Aceita a homologação. Corpo: `{nota?, comentario?}`, com `nota` inteira de 1 a 5. Só o Solicitante, com o Chamado Em homologação |
| `POST /api/v1/chamados/{chamadoId}/homologacao/reprovar` | escrita | Reprova a homologação. Corpo: `{motivo}` |
| `GET /api/v1/chamados/{chamadoId}/comentarios` | leitura | Comentários, do mais antigo ao mais novo, com anexos. O negócio não vê os internos |
| `POST /api/v1/chamados/{chamadoId}/comentarios` | escrita | Comenta, com anexos opcionais. Corpo: `{texto, interno?, paraOSolicitante?}`; `interno: true` só para o Time, `paraOSolicitante: true` manda ao Solicitante externo. Responde 201 com `{id}` |
| `PATCH /api/v1/comentarios/{comentarioId}` | escrita | Corrige o texto do próprio comentário. Corpo: `{texto}` |
| `GET /api/v1/chamados/{chamadoId}/alteracoes` | leitura | Registro de alterações do Chamado e dos comentários: `[{campo, valorAnterior, valorNovo, comentarioId, autor, em}]`. Só para o Time |

### Triagem

Só Administrador e Gerente, nos Projetos a que têm acesso, salvo o repasse.

| Método e caminho | Escopo | O que faz |
|---|---|---|
| `GET /api/v1/triagem` | leitura | Chamados Abertos que aguardam Triagem, do mais antigo ao mais novo, com `paradoHaDias` |
| `POST /api/v1/chamados/{chamadoId}/aceitar` | escrita | Aceita: o Chamado vai para Em análise |
| `POST /api/v1/chamados/{chamadoId}/recusar` | escrita | Recusa. Corpo: `{motivo, duplicadoDeId?}`; o motivo fica visível ao negócio |
| `POST /api/v1/chamados/{chamadoId}/repassar` | escrita | Leva um Chamado externo Recebido para a Triagem. Só Usuário de negócio |
| `POST /api/v1/chamados/{chamadoId}/mesclar` | escrita | Mescla este Chamado, duplicado, no original. Corpo: `{originalId}` |
| `POST /api/v1/chamados/{chamadoId}/reabrir` | escrita | Reabre um Chamado Concluído ou Recusado. Corpo: `{}` para Recusado; para Concluído, `{itemId}` (um Item Concluído do Chamado) ou `{novoItem: {titulo, tipo, descricao?}}` |

### Itens

Só para o Time (Administrador, Gerente e Desenvolvedor do Projeto). O negócio recebe 404.

| Método e caminho | Escopo | O que faz |
|---|---|---|
| `GET /api/v1/projetos/{projetoId}/itens` | leitura | Itens das Sprints e do Backlog |
| `POST /api/v1/projetos/{projetoId}/itens` | escrita | Cria um Item no fim do Backlog. Corpo: `{titulo, tipo, descricao?, responsavelId?, pontos?, chamadoId?, epicoId?, anexoIds?}`, com `tipo` `historia`, `defeito` ou `tarefa_tecnica`; `anexoIds` são anexos do Chamado de origem que o Item leva junto. Responde 201 com `{id, numero}` |
| `GET /api/v1/itens/{itemId}` | leitura | Um Item, com Chamado, Sprint, Épico, responsável, anexos e bloqueadores |
| `PATCH /api/v1/itens/{itemId}` | escrita | Edita. Mesmos campos da criação, menos `anexoIds`; `null` em `responsavelId`, `pontos`, `chamadoId` ou `epicoId` limpa o campo |
| `POST /api/v1/itens/{itemId}/cancelar` | escrita | Cancela o Item |
| `GET /api/v1/itens/{itemId}/alteracoes` | leitura | Registro de alterações do Item e dos comentários dele |
| `GET /api/v1/itens/{itemId}/comentarios` | leitura | Comentários do Item, do mais antigo ao mais novo |
| `POST /api/v1/itens/{itemId}/comentarios` | escrita | Comenta no Item. Corpo: `{texto}`, sem anexos. Só o Time vê. Responde 201 com `{id}`; a correção é por `PATCH /comentarios/{comentarioId}` |
| `GET /api/v1/projetos/{projetoId}/backlog` | leitura | O Backlog na Ordem, com bloqueios. Filtro opcional: `epicoId` |
| `POST /api/v1/itens/{itemId}/ordem` | escrita | Move o Item no Backlog. Corpo: `{movimento}`, com `cima`, `baixo` ou `topo`. Só Administrador e Gerente |
| `POST /api/v1/itens/{itemId}/bloqueios` | escrita | Registra que o Item é bloqueado por outro. Corpo: `{numero}`, o número do Item bloqueador (12 para I-12) |
| `DELETE /api/v1/itens/{itemId}/bloqueios/{bloqueadorId}` | escrita | Remove o Bloqueio |
| `GET /api/v1/projetos/{projetoId}/responsaveis` | leitura | Quem pode ser responsável por Itens do Projeto |

### Épicos

Só para o Time.

| Método e caminho | Escopo | O que faz |
|---|---|---|
| `GET /api/v1/projetos/{projetoId}/epicos` | leitura | Épicos do Projeto, abertos primeiro, com progresso |
| `POST /api/v1/projetos/{projetoId}/epicos` | escrita | Cria. Corpo: `{titulo, descricao?}`. Responde 201 com `{id, numero}` |
| `GET /api/v1/epicos/{epicoId}` | leitura | Um Épico, com os Itens não cancelados e o progresso |
| `PATCH /api/v1/epicos/{epicoId}` | escrita | Edita. Corpo: `{titulo?, descricao?}` |
| `POST /api/v1/epicos/{epicoId}/encerrar` | escrita | Encerra: o Épico não recebe Itens novos |
| `POST /api/v1/epicos/{epicoId}/reabrir` | escrita | Reabre um Épico encerrado |

### Sprints e Quadro

Só para o Time, salvo o Progresso da sprint, que o negócio também vê.

| Método e caminho | Escopo | O que faz |
|---|---|---|
| `GET /api/v1/projetos/{projetoId}/sprints` | leitura | Sprints do Projeto, com os Itens de cada uma |
| `POST /api/v1/projetos/{projetoId}/sprints` | escrita | Cria uma Sprint planejada. Corpo: `{inicio?, fim?}` (AAAA-MM-DD); sem datas, segue a configuração de Sprints do Projeto. Responde 201 com `{id, numero, nome, inicio, fim}` |
| `PATCH /api/v1/sprints/{sprintId}` | escrita | Renomeia e muda as datas. Corpo: `{nome?, inicio?, fim?}`; `inicio` e `fim` vão juntos |
| `POST /api/v1/sprints/{sprintId}/iniciar` | escrita | Inicia; só uma Sprint ativa por Projeto |
| `POST /api/v1/sprints/{sprintId}/encerrar` | escrita | Encerra; os Itens não concluídos voltam ao Backlog |
| `POST /api/v1/sprints/{sprintId}/cancelar` | escrita | Cancela uma Sprint planejada; os Itens voltam ao Backlog |
| `POST /api/v1/itens/{itemId}/sprint` | escrita | Põe o Item numa Sprint planejada ou ativa. Corpo: `{sprintId}`, ou `{sprintId: null}` para devolver ao Backlog |
| `GET /api/v1/projetos/{projetoId}/quadro` | leitura | O Quadro da Sprint ativa: `{sprint, colunas, responsaveis, responsavelId}`, com uma coluna por status. Filtro opcional: `responsavelId` |
| `POST /api/v1/itens/{itemId}/status` | escrita | Move o Item da Sprint ativa no Quadro. Corpo: `{status}`, com `a_fazer`, `em_andamento`, `em_revisao` ou `concluido`. Tirar de `concluido` o Item de um Chamado Em homologação é só do Gerente ou do Administrador; depois do aceite, ninguém tira: reabra o Chamado. Responde `{bloqueadoPor}`: mover é permitido, mas a lista avisa os bloqueadores pendentes |
| `GET /api/v1/projetos/{projetoId}/progresso` | leitura | Progresso da sprint: a ativa e as encerradas, como a tela mostra ao negócio |
| `GET /api/v1/projetos/{projetoId}/metricas` | leitura | Métricas do Projeto |

### Gestão: Projetos, vínculos e usuários

Só Administrador, salvo `GET /projetos/{projetoId}`, que vale para quem alcança o Projeto. Trocar senha, verificação em duas etapas (inclusive a redefinição das duas etapas de outra pessoa) e Tokens de API ficam fora da API: um token vazado não mexe em credenciais.

| Método e caminho | Escopo | O que faz |
|---|---|---|
| `POST /api/v1/projetos` | escrita | Cria um Projeto. Corpo: `{nome, descricao?, publico?}`; só com `publico: true` ele aceita Chamados pelo formulário público. Responde 201 com `{id}` |
| `GET /api/v1/projetos/arquivados` | leitura | Projetos arquivados |
| `GET /api/v1/projetos/{projetoId}` | leitura | O Projeto, com `publico`, limites de parado, Metas de atendimento e pessoas vinculadas |
| `PATCH /api/v1/projetos/{projetoId}` | escrita | Edita. Corpo: `{nome?, descricao?, publico?}`; `publico: false` barra novos Chamados externos, e os já abertos seguem |
| `POST /api/v1/projetos/{projetoId}/arquivar` | escrita | Arquiva; nada é apagado |
| `POST /api/v1/projetos/{projetoId}/desarquivar` | escrita | Desarquiva |
| `GET /api/v1/projetos/{projetoId}/vinculaveis` | leitura | Pessoas que ainda podem ser vinculadas ao Projeto |
| `POST /api/v1/projetos/{projetoId}/vinculos` | escrita | Vincula. Corpo: `{usuarioId}` |
| `DELETE /api/v1/projetos/{projetoId}/vinculos/{usuarioId}` | escrita | Desvincula |
| `GET /api/v1/usuarios` | leitura | Usuários, com `situacao` (`convidado`, `ativo` ou `desativado`) |
| `POST /api/v1/usuarios` | escrita | Convida por e-mail. Corpo: `{email, nome, papel, username?}`, com `papel` `administrador`, `gerente`, `desenvolvedor` ou `negocio`. Convidar de novo quem não aceitou reenvia o convite. Responde 201 com `{id}` |
| `PATCH /api/v1/usuarios/{usuarioId}` | escrita | Edita. Corpo: `{email?, username?, nome?, papel?}` |
| `POST /api/v1/usuarios/{usuarioId}/desativar` | escrita | Desativa: a pessoa perde o acesso na hora, inclusive pelos tokens |
| `POST /api/v1/usuarios/{usuarioId}/reativar` | escrita | Reativa |

### Configurações do Projeto e Painel

Só Administrador e Gerente do Projeto. A leitura da configuração de Sprints vale para todo o Time; os limites e as metas também aparecem em `GET /projetos/{projetoId}`.

| Método e caminho | Escopo | O que faz |
|---|---|---|
| `GET /api/v1/projetos/{projetoId}/configuracoes/sprints` | leitura | `{duracaoEmSemanas, diaDeInicio}` |
| `PUT /api/v1/projetos/{projetoId}/configuracoes/sprints` | escrita | Corpo: `{duracaoEmSemanas, diaDeInicio}`, com `diaDeInicio` de 0 (domingo) a 6 |
| `GET /api/v1/projetos/{projetoId}/configuracoes/limites-de-parado` | leitura | `{entrada, homologacao}`, em dias |
| `PUT /api/v1/projetos/{projetoId}/configuracoes/limites-de-parado` | escrita | Corpo: `{entrada, homologacao}` |
| `GET /api/v1/projetos/{projetoId}/configuracoes/metas` | leitura | Metas de atendimento por Urgência: `{alta, media, baixa}`, cada uma `{resposta, entrega}` em horas |
| `PUT /api/v1/projetos/{projetoId}/configuracoes/metas` | escrita | Corpo no mesmo formato da leitura |
| `GET /api/v1/projetos/{projetoId}/automacoes` | leitura | O catálogo de Automações, com `ligada` e os `valores` dos parâmetros |
| `PUT /api/v1/projetos/{projetoId}/automacoes/{regra}` | escrita | Liga, desliga e ajusta uma regra, como `lembrar_homologacao`. Corpo: `{ligada, parametros?}`, como `{"ligada": true, "parametros": {"dias": 5}}` |
| `GET /api/v1/projetos/{projetoId}/webhooks` | leitura | Webhooks de saída, com o segredo e as últimas Entregas |
| `POST /api/v1/projetos/{projetoId}/webhooks` | escrita | Cadastra. Corpo: `{url, eventos}`, com eventos `chamado_aberto` e `status_do_chamado`. Responde 201 com `{id}` |
| `POST /api/v1/webhooks/{webhookId}/segredo` | escrita | Gera um segredo novo |
| `DELETE /api/v1/webhooks/{webhookId}` | escrita | Apaga o Webhook de saída e suas Entregas |
| `POST /api/v1/entregas/{entregaId}/reenviar` | escrita | Devolve à fila uma Entrega que falhou |
| `GET /api/v1/painel` | leitura | Painel do gestor |

### Notificações e anexos

Cada pessoa vê e marca só as próprias notificações.

| Método e caminho | Escopo | O que faz |
|---|---|---|
| `GET /api/v1/notificacoes` | leitura | `{naoLidas, notificacoes}`, da mais nova à mais antiga. Filtros opcionais: `naoLidas=true` e `limite` (até 200; padrão 100) |
| `POST /api/v1/notificacoes/{notificacaoId}/lida` | escrita | Marca como lida |
| `POST /api/v1/notificacoes/{notificacaoId}/nao-lida` | escrita | Marca como não lida |
| `POST /api/v1/notificacoes/lidas` | escrita | Marca todas como lidas |
| `GET /api/v1/anexos/{anexoId}` | leitura | Baixa o arquivo, com o mesmo acesso da tela: quem vê o Chamado vê os anexos dele, e anexo de comentário interno só o Time. Os ids vêm em `anexos` de `GET /chamados/{chamadoId}` e dos comentários |

## Anexos no envio

Abrir Chamado e comentar aceitam arquivos. Para mandá-los, use `multipart/form-data` com o corpo JSON de sempre na parte `dados` e cada arquivo numa parte `anexos`. Valem os limites da tela: até 5 arquivos, com o tamanho máximo e os tipos aceitos da instalação. A requisição precisa de `Content-Length`. Sem arquivos, as rotas seguem aceitando JSON.

```bash
curl -X POST https://intervo.exemplo/api/v1/projetos/<projetoId>/chamados \
  -H "Authorization: Bearer intervo_..." \
  -F 'dados={"titulo": "Guia não emite", "descricao": "Tela em branco.", "tipo": "problema", "urgencia": "alta"}' \
  -F "anexos=@tela.png;type=image/png"
```

Os status de Chamado são `recebido`, `aberto`, `em_analise`, `planejado`, `em_desenvolvimento`, `em_homologacao`, `concluido`, `recusado` e `cancelado`.

## Exemplo: abrir um Chamado

```bash
curl -X POST https://intervo.exemplo/api/v1/projetos/<projetoId>/chamados \
  -H "Authorization: Bearer intervo_..." \
  -H "Content-Type: application/json" \
  -d '{"titulo": "Guia não emite", "descricao": "Ao clicar em Emitir, a tela fica em branco.", "tipo": "problema", "urgencia": "alta"}'
```
