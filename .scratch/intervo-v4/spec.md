# Intervo: quarta versão

Status: needs-triage

Vocabulário conforme `GLOSSARY.md`. Parte da terceira versão (`.scratch/intervo-v3/spec.md`), já entregue. Onde esta especificação contradiz as anteriores, vale esta.

## Problem Statement

A terceira versão abriu o Intervo para outros sistemas pela API, mas só no sentido de quem pergunta. Quem quer reagir a um Chamado novo ou a uma mudança de status (um canal de chat, um painel externo, um sistema de atendimento) precisa consultar a API de tempos em tempos, e ainda assim descobre a mudança com atraso.

Dentro do Projeto, a Homologação é o gargalo mais comum. O Chamado chega a Em homologação, o negócio não aceita nem reprova, e ele fica parado. O destaque de Chamado parado avisa o Time, mas ninguém lembra o negócio, que é quem precisa agir.

## Solution

Duas fases, entregues nesta ordem, cada uma em fatias verticais com teste nos casos de uso:

1. **Webhooks de saída**: o Projeto avisa URLs cadastradas quando um Chamado é aberto e quando muda de status. Cada aviso vira uma Entrega guardada, enviada por um comando agendado com novas tentativas, e o histórico aparece nas Configurações.
2. **Automações**: um catálogo fixo de regras que o gestor liga e ajusta por Projeto. A primeira regra é Lembrar homologação.

As duas fases são independentes entre si.

## User Stories

### Webhooks de saída

1. Como Gerente, quero cadastrar uma URL nas Configurações do Projeto para que outro sistema seja avisado quando um Chamado é aberto ou muda de status.
2. Como Gerente, quero escolher quais eventos cada URL recebe, para não mandar ruído a quem só quer saber de Chamados novos.
3. Como dono do sistema que recebe, quero conferir uma assinatura em cada aviso para ter certeza de que veio do Intervo.
4. Como dono do sistema que recebe, quero que um aviso perdido por indisponibilidade minha chegue depois, sem eu precisar consultar a API.
5. Como Gerente, quero ver as últimas entregas com resultado e erro para descobrir por que o outro sistema não reagiu.
6. Como Gerente, quero apagar uma URL sem perder o restante da configuração do Projeto.

### Automações

7. Como Gerente, quero ligar regras prontas no Projeto sem escrever código nem montar condições.
8. Como Gerente, quero que o Solicitante e os Usuários de negócio do Projeto recebam um lembrete quando um Chamado passa N dias Em homologação, para que alguém aceite ou reprove.
9. Como Usuário de negócio, quero que o lembrete traga o link direto para o Chamado, para decidir ali mesmo.
10. Como Time, quero ver na Linha do tempo que o lembrete foi enviado, para não cobrar o negócio duas vezes.

## Implementation Decisions

### Webhooks de saída

- Tabela `webhooks_de_saida` por Projeto: URL, eventos assinados (`chamado_aberto`, `status_do_chamado`), segredo, quem criou e quando. Um Projeto pode ter várias URLs.
- Só Administrador e Gerente do Projeto gerenciam, com a mesma regra da Integração com Git (`exigirGestor` mais `exigirTimeEmProjetoAtivo`).
- A URL precisa ser `https`. Endereços de loopback, de rede privada e de link local são recusados no cadastro (quando a URL traz o IP ou `localhost`) e de novo em cada entrega, depois de resolver o nome, para que o webhook não sirva de porta para a rede interna. Redirecionamentos não são seguidos. A variável `WEBHOOKS_PERMITIR_REDE_LOCAL=1` libera `http` e rede local, só para desenvolvimento e testes.
- O segredo é gerado pelo Intervo, fica visível aos gestores como o da Integração com Git e pode ser regenerado.
- Os eventos nascem no mesmo ponto em que já nascem as notificações: em `registrarMudancaDeStatus`, por onde passam a abertura do Chamado (pela tela, pela API, pela Importação e pelo formulário público) e toda mudança de status. Status anterior vazio é "Chamado aberto"; o Repasse é uma mudança de status. Cada evento vira uma linha em `entregas_de_webhook_de_saida`, na mesma transação da mudança, uma por URL assinante. A tabela `entregas_de_webhook` já existe e guarda os avisos recebidos do Git, por isso o nome diferente.
- Corpo JSON:

  ```json
  {
    "evento": "status_do_chamado",
    "entrega": "<uuid>",
    "ocorridoEm": "2026-12-12T14:00:00Z",
    "projeto": { "id": "...", "nome": "..." },
    "chamado": { "id": "...", "numero": 42, "titulo": "...", "status": "em_homologacao", "urgencia": "alta", "link": "https://.../chamados/..." },
    "mudanca": { "de": "em_desenvolvimento", "para": "em_homologacao" }
  }
  ```

  `mudanca` só aparece em `status_do_chamado`. O corpo é montado na hora do evento e guardado como foi gerado, para que uma nova tentativa envie exatamente o mesmo conteúdo.
- Cabeçalhos: `X-Intervo-Evento`, `X-Intervo-Entrega` (o mesmo uuid em todas as tentativas, para o receptor descartar repetidos) e `X-Intervo-Assinatura: sha256=<HMAC-SHA256 do corpo com o segredo, em hexadecimal>`.
- O comando `pnpm webhooks`, agendado a cada minuto, pega as entregas pendentes com `proximaTentativaEm` vencida usando `FOR UPDATE SKIP LOCKED` e faz um POST com tempo limite de 10 segundos. Resposta 2xx é sucesso. Qualquer outra resposta, erro de rede ou tempo esgotado agenda nova tentativa em 1 minuto, 5 minutos, 30 minutos, 2 horas, 6 horas e 12 horas, cerca de 21 horas no total. Depois da sétima falha a entrega fica como Falhou e não é mais tentada.
- Cada tentativa guarda o código HTTP, até 500 caracteres do corpo da resposta ou a mensagem de erro, e o instante.
- O mesmo comando apaga entregas com mais de 30 dias.
- Não há desligar: apagar a URL descarta as entregas pendentes e o histórico.

### Histórico de entregas

- A seção "Webhooks de saída" das Configurações lista as URLs e, para cada uma, as últimas 20 entregas: evento, Chamado, situação (Pendente, Entregue, Falhou), tentativas, último código HTTP e último erro.
- O botão "Reenviar" numa entrega que Falhou devolve-a à fila com o contador de tentativas zerado.

### Automações

- Catálogo fixo no código: cada regra tem chave, nome, descrição e parâmetros com valor padrão. Não há editor de condições.
- Tabela `automacoes` por Projeto: chave da regra, ligada/desligada, parâmetros (JSON validado pela regra), quem alterou e quando. Sem linha, a regra está desligada.
- Seção "Automações" nas Configurações do Projeto, gerenciada pelo Administrador e pelo Gerente do Projeto. Mostra todas as regras do catálogo com um interruptor e os parâmetros.
- O comando `pnpm automacoes`, agendado de hora em hora, roda todas as regras ligadas em todos os Projetos ativos. Cada regra é idempotente: rodar duas vezes seguidas não repete efeito.

### Lembrar homologação

- Parâmetro: dias em Em homologação, padrão 3, de 1 a 30.
- Quando um Chamado está Em homologação há N dias ou mais (contados desde o último evento de status), o comando manda um e-mail ao Solicitante e aos Usuários de negócio ativos vinculados ao Projeto, sem repetir destinatário. Solicitante externo recebe pelo link de acompanhamento, como nas outras notificações.
- O e-mail diz há quantos dias o Chamado espera, lembra que aceitar encerra e reprovar devolve ao desenvolvimento, e traz o link direto.
- O lembrete é enviado uma vez por passagem em Em homologação. Se o Chamado for reprovado e voltar, a nova passagem ganha novo lembrete.
- O envio vira um evento `lembrete_de_homologacao` na Linha do tempo, feito por "Automação". O próprio evento serve de controle de repetição: a regra só lembra Chamados sem esse evento depois da última entrada em Em homologação.
- O destaque de Chamado parado continua como está: são coisas diferentes. Um avisa o Time; o outro cobra o negócio.

## Testing Decisions

- Mesmo padrão das versões anteriores: cada fatia testa comportamento observável nos casos de uso, contra PostgreSQL real.
- A entrega de webhook recebe o `fetch` pelo `Contexto`, como o correio, para que os testes usem um receptor falso. Testes cobrem a assinatura, a fila de novas tentativas com `avancarHoras`, o limite de tentativas, o Reenviar e duas execuções simultâneas do comando sem entrega dobrada.
- A recusa de endereços de rede local tem teste próprio, com a resolução de nome também injetada.
- Lembrar homologação é testado como o Resumo diário: com o relógio do `Contexto`, incluindo idempotência e nova passagem depois de reprovação.
- Um percurso de ponta a ponta cobre cadastrar uma URL e ligar a regra nas Configurações.

## Out of Scope

Continua valendo a lista das versões anteriores, com a exceção que esta versão traz para dentro: webhooks de saída.

Também fica fora:

- Outros eventos de webhook (comentários, Itens, Sprints).
- Editor de regras ou condições livres em Automações.
- Outras regras do catálogo, como aceite tácito, Responsável padrão e cancelar Recebido parado.
- Login com Google ou Microsoft, OAuth para a API, notificações push.
- Kanban, colunas e campos configuráveis, subtarefas.
- Exportação em PDF ou Excel, ferramentas de LGPD, multi-tenant.

## Further Notes

Decisões tomadas no planejamento (12/12/2026):

- **Webhooks:** só "Chamado aberto" e "Status do chamado". Entrega por fila com novas tentativas por até cerca de 24 horas.
- **Automações:** catálogo de regras, não editor. Única regra nesta versão: Lembrar homologação.
- Termos novos para o `GLOSSARY.md`: Webhook de saída, Entrega, Automação e Lembrete de homologação. "Automação" passa a valer só para o catálogo, e a Integração com Git continua evitando o termo. Cada fatia atualiza o glossário quando introduz o termo.
