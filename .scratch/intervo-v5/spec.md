# Intervo: quinta versão

Status: needs-triage

Vocabulário conforme `GLOSSARY.md`. Parte da quarta versão (`.scratch/intervo-v4/spec.md`), já entregue. Onde esta especificação contradiz as anteriores, vale esta.

## Problem Statement

A API da terceira versão cobre seis rotas: listar Projetos, Chamados e Itens, abrir Chamado, ver Chamado e comentar. Quem quer automatizar o trabalho, seja um sistema ou um agente de IA, esbarra no resto: não consegue fazer a Triagem, criar e mover Itens, conduzir Sprints, homologar nem configurar Projetos. Tudo isso só existe na tela.

## Solution

A API passa a fazer tudo que a tela faz. Uma pessoa autenticada por Token de API pode, pela API, exatamente o que o papel dela permite na tela, nem mais nem menos. Cada rota chama o mesmo caso de uso da tela, então permissões, validações, Linha do tempo, Registro de alterações, notificações e Webhooks de saída valem iguais.

Um agente de IA usa a API como qualquer pessoa: o Administrador cria para ele um usuário com o papel desejado, vinculado aos Projetos certos, e esse usuário cria um Token de API. O histórico mostra o nome do agente.

Um servidor MCP sobre esta API fica para depois.

## User Stories

### Base

1. Como integrador, quero saber pela API quem é o dono do token e qual o papel dele, para o agente decidir o que tentar.
2. Como integrador, quero rotas e erros previsíveis em todo o Intervo, para escrever um cliente só.

### Chamados

3. Como Usuário de negócio, quero abrir, editar, cancelar, comentar e homologar Chamados pela API.
4. Como Gerente, quero fazer a Triagem pela API: aceitar, recusar, repassar Chamados externos, mesclar duplicados e reabrir.
5. Como pessoa do Time, quero ler a Linha do tempo, os comentários e o Registro de alterações de um Chamado pela API.

### Itens, Sprints e Quadro

6. Como pessoa do Time, quero criar, editar, cancelar e ordenar Itens, e gerenciar Bloqueios e Épicos pela API.
7. Como Gerente, quero criar, iniciar, encerrar e cancelar Sprints e mover Itens entre Backlog e Sprint pela API.
8. Como Desenvolvedor, quero mudar o status dos meus Itens no Quadro pela API.

### Gestão

9. Como Administrador, quero criar, editar e arquivar Projetos, vincular pessoas e convidar, editar e desativar usuários pela API.
10. Como Gerente, quero ler e mudar as Configurações do Projeto pela API: Sprints, limites de parado, Metas de atendimento, Automações e Webhooks de saída.
11. Como gestor, quero ler o Painel do gestor, o Progresso da sprint e as métricas pela API.

### Notificações e anexos

12. Como qualquer pessoa, quero listar e marcar minhas notificações pela API.
13. Como qualquer pessoa, quero anexar arquivos e baixar anexos pela API.

## Implementation Decisions

### Autenticação e alcance

- Continua o Token de API pessoal no cabeçalho `Authorization: Bearer`. Não há login por e-mail e senha na API: isso abriria uma porta para tentativa de senhas e contornaria a verificação em duas etapas, que Administrador e Gerente são obrigados a usar.
- O token age com o papel e os vínculos atuais do dono. Mudar o papel ou desativar a pessoa vale na hora para os tokens dela.
- Escopos continuam dois: leitura e escrita. Toda rota que não é `GET` exige escrita.
- Fica fora da API só o que mexe nas credenciais da própria conta: trocar senha, verificação em duas etapas e criar ou revogar Tokens de API. Um token vazado não pode trocar a senha do dono, desligar as duas etapas nem criar outro token para continuar valendo depois de revogado.
- A Integração com Git também fica fora: o segredo dela é dado ao provedor de Git, e não há caso de uso para um sistema configurá-la.

### Rotas

- Um único arquivo de rota, `src/app/api/v1/[...caminho]/route.ts`, despacha para uma tabela em `src/servidor/rotas-da-api.ts`: método, padrão do caminho (como `/chamados/:chamadoId/aceitar`), escopo e a função. As seis rotas atuais migram para a tabela sem mudar caminho nem resposta. Uma rota inexistente responde 404; um método não aceito num caminho existente responde 405 com `Allow`.
- Recursos no plural (`/projetos`, `/chamados`, `/itens`, `/sprints`, `/epicos`, `/usuarios`, `/notificacoes`, `/anexos`). Edição de campos com `PATCH`. Ações do ciclo de vida com `POST` num subcaminho de verbo, no mesmo nome da tela: `/chamados/:id/aceitar`, `/recusar`, `/cancelar`, `/reabrir`, `/repassar`, `/mesclar`, `/homologacao/aceitar`, `/homologacao/reprovar`; `/sprints/:id/iniciar`, `/encerrar`, `/cancelar`; `/itens/:id/status`, `/itens/:id/sprint`, `/itens/:id/ordem`, `/itens/:id/cancelar`.
- Cada rota é fina: lê o corpo, chama o caso de uso e devolve um JSON enxuto. Nada de regra na camada da API.
- Respostas seguem o que já existe: 201 com `{id}` (e `numero`, quando houver) para criação, 200 com o recurso ou `{}` para ações, e os mesmos 401, 403, 404, 422 e 429.
- `GET /api/v1/eu` devolve `{id, nome, email, papel, escrita}`.
- Listas devolvem tudo, como a tela. `shortcut:` sem paginação; acrescentar `limite` e `cursor` quando um Projeto passar de alguns milhares de Chamados.

### Anexos

- Upload em `multipart/form-data` nas rotas que aceitam anexo na tela (abrir Chamado, comentar, criar Item), com os mesmos limites de tamanho e tipo. Sem arquivo, as rotas seguem aceitando JSON.
- `GET /api/v1/anexos/:anexoId` devolve o arquivo, com o mesmo controle de acesso da tela.

### Documentação

- `docs/api.md` lista todas as rotas, agrupadas como os tickets, com escopo, corpo e resposta.
- Um teste confere que toda rota da tabela aparece em `docs/api.md`, para a documentação não ficar para trás.

## Testing Decisions

- Mesmo padrão de `rotas-da-api.test.ts`: cada rota é chamada com `Request` e contexto de teste, contra PostgreSQL real. O foco é a ligação: corpo lido certo, caso de uso chamado, resposta no formato prometido. As regras já estão testadas nos casos de uso.
- Para cada grupo, um teste de papel: a mesma rota com token de quem pode e de quem não pode (404 ou 422, como a tela).
- Um percurso de ponta a ponta cobre um agente ficcional fazendo o ciclo completo pela API: abrir Chamado (negócio), aceitar, criar Item, pôr na Sprint, iniciar, concluir o Item e homologar.

## Out of Scope

- Servidor MCP. Vem depois, sobre esta API.
- Login por senha na API, OAuth e tokens de aplicação (sem pessoa por trás).
- Senha, duas etapas e Tokens de API pela API.
- Integração com Git, Importação e exportação CSV pela API.
- Paginação.

## Further Notes

Decisões tomadas no planejamento (12/12/2026):

- A API primeiro; MCP depois.
- A pessoa autenticada pela API faz tudo que o papel dela permite.
- Nenhum termo novo para o `GLOSSARY.md`. "Agente" não vira termo: para o Intervo, é um usuário como outro.
