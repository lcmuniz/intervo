# API do Intervo (v1)

A API serve para outro sistema consultar e abrir Chamados em nome de uma pessoa. Cada pessoa cria os próprios tokens em **Minha conta → Tokens de API** e escolhe, na criação, se o token só lê ou também escreve. O token age com os acessos de quem o criou: vê os mesmos Projetos e Chamados e faz o que essa pessoa faria na tela. O token aparece uma única vez. Revogar vale na hora.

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

| Método e caminho | Escopo | O que faz |
|---|---|---|
| `GET /api/v1/eu` | leitura | Quem é o dono do token: `{id, nome, email, papel, escrita}` |
| `GET /api/v1/projetos` | leitura | Projetos ativos que a pessoa alcança: `[{id, nome}]` |
| `GET /api/v1/projetos/{projetoId}/chamados` | leitura | Chamados do Projeto, do mais novo ao mais antigo. Filtros opcionais: `status` (vários separados por vírgula, como `aberto,em_analise`), `tipo` (`problema` ou `funcionalidade`) e `busca` |
| `POST /api/v1/projetos/{projetoId}/chamados` | escrita | Abre um Chamado. Corpo: `{titulo, descricao, tipo, urgencia}`, com `urgencia` `baixa`, `media` ou `alta`. Só Usuário de negócio abre Chamados. Responde 201 com `{id, numero}` |
| `GET /api/v1/chamados/{chamadoId}` | leitura | Um Chamado, com status, previsão e os Itens vinculados |
| `POST /api/v1/chamados/{chamadoId}/comentarios` | escrita | Comenta. Corpo: `{texto, interno?}`; `interno: true` só para o Time. Responde 201 com `{id}` |
| `GET /api/v1/projetos/{projetoId}/itens` | leitura | Itens das Sprints e do Backlog. Só para o Time |

Os status de Chamado são `recebido`, `aberto`, `em_analise`, `planejado`, `em_desenvolvimento`, `em_homologacao`, `concluido`, `recusado` e `cancelado`.

## Exemplo: abrir um Chamado

```bash
curl -X POST https://intervo.exemplo/api/v1/projetos/<projetoId>/chamados \
  -H "Authorization: Bearer intervo_..." \
  -H "Content-Type: application/json" \
  -d '{"titulo": "Guia não emite", "descricao": "Ao clicar em Emitir, a tela fica em branco.", "tipo": "problema", "urgencia": "alta"}'
```
