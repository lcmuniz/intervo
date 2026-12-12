# Plano de design do Intervo

Trabalha dentro de `MASTER.md`. Onde este plano e o `MASTER.md` divergem, vale este plano, e o motivo está registrado em "O que mudou em relação ao MASTER".

## Assunto, público e trabalho da interface

O Intervo é uma ferramenta interna. Duas pessoas a usam com perguntas diferentes:

- O **Usuário de negócio** abre um Chamado e volta para perguntar uma coisa só: em que pé está e quando fica pronto.
- O **Time** faz a Triagem, planeja Sprints e move Itens no Quadro, muitas vezes ao dia.

O trabalho da interface é responder "em que pé está" sem que ninguém precise ler. O que distingue o Intervo de um rastreador de tarefas qualquer é que o status do Chamado não é escolhido por ninguém: ele decorre do trabalho (ADR 0001). A interface mostra isso como um percurso.

## Cor

Do `MASTER.md`, com os ajustes de contraste listados adiante.

| Nome | Hex | Uso |
|---|---|---|
| Tinta | `#134E4A` | Texto principal e títulos |
| Apoio | `#475569` | Texto secundário, metadados |
| Fundo | `#F0FDFA` | Fundo da página |
| Papel | `#FFFFFF` | Cartões, campos |
| Suave | `#E8F1F4` | Faixas, colunas do Quadro, estados inativos |
| Linha | `#C7E7E1` | Bordas e divisórias |
| Teal | `#0D9488` | Preenchimentos, percurso, foco |
| Teal escuro | `#0F766E` | Links e texto em teal, botão secundário em destaque |
| Ação | `#C2410C` | O botão principal de cada tela, com texto branco |
| Erro | `#B91C1C` | Mensagens de erro, Recusa |

Status têm cor própria, sempre acompanhada de texto e de uma forma, nunca sozinha:

| Status do chamado | Cor | Forma do marcador |
|---|---|---|
| Aberto | ardósia `#475569` | anel vazio |
| Em análise | âmbar `#92400E` sobre `#FEF3C7` | anel meio cheio |
| Planejado | azul `#1D4ED8` sobre `#DBEAFE` | anel com ponto |
| Em desenvolvimento | teal `#0F766E` sobre `#CCFBF1` | disco com anel |
| Concluído | verde `#166534` sobre `#DCFCE7` | disco cheio |
| Recusado | vermelho `#B91C1C` sobre `#FEE2E2` | disco com traço |

## Tipografia

Plus Jakarta Sans em tudo, carregada pelo `next/font` (sem requisição a terceiros em tempo de uso). Uma família só: a hierarquia vem de tamanho e peso.

| Papel | Tamanho / altura | Peso |
|---|---|---|
| Título de página | 24 / 32 | 700 |
| Título de seção | 18 / 28 | 600 |
| Corpo | 16 / 24 | 400 |
| Apoio, metadados, rótulos de campo | 14 / 20 | 400 e 500 |
| Selos | 12 / 16 | 600 |

Nada abaixo de 12px. Datas, pontos, percentuais e contagens usam `tabular-nums`. Linhas de texto corrido limitadas a cerca de 70 caracteres.

## Layout

Tudo alinhado à esquerda, em uma coluna de até 1152px, inclusive o Quadro. A primeira versão dava 1408px ao Quadro, mas ele ficava desalinhado do cabeçalho e das abas; as quatro colunas cabem em 1152px.

```
┌──────────────────────────────────────────────────────────────┐
│ Intervo   Projetos  Triagem  Usuários            Ana  [Sair] │  barra: papel branco, linha embaixo
├──────────────────────────────────────────────────────────────┤
│ Portal do contribuinte                                       │  nome do Projeto
│ [Chamados] Progresso  Backlog  Sprints  Quadro  Pessoas      │  seções: quebram em duas linhas no celular
│                                                              │
│ Chamados                                    [Abrir Chamado]  │
│ ┌──────────────────────────────────────────────────────────┐ │
│ │ ◐ Guia de ITCD não emite                    Em análise   │ │  lista de linhas, não tabela:
│ │   Problema, urgência alta. Nina, 10/12/2026. Sem previsão│ │  funciona igual em 390px e 1440px
│ ├──────────────────────────────────────────────────────────┤ │
│ │ ● Relatório de arrecadação                  Concluído    │ │
│ └──────────────────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────────────────┘
```

Página do Chamado, onde fica o elemento marcante:

```
│ Guia de ITCD não emite                                       │
│                                                              │
│ ●━━━━━━━━●━━━━━━━━◉─ ─ ─ ─ ○─ ─ ─ ─ ○                        │  o percurso
│ Aberto   Em       Planejado  Em desen-  Concluído            │
│          análise             volvimento                      │
│                                                              │
│ Previsão 15/01/2027   Problema   Urgência alta   Nina        │
```

## O elemento marcante: o percurso

Uma linha com as cinco paradas do Chamado, de Aberto a Concluído. As paradas já passadas ficam preenchidas em teal, a atual é maior e tem anel, as futuras são contornos ligados por linha tracejada. É a resposta visual a "em que pé está", e é o único lugar em que a interface se permite um gesto gráfico. No celular, o percurso fica na vertical.

Sob cada parada já alcançada fica a data em que o Chamado chegou a ela. Como o percurso já diz o status, a página do Chamado não repete o selo.

Nas listas, cada Chamado leva um marcador de status com forma e cor próprias (círculo vazio, meio círculo, ponto, seta, visto, traço), para que o status se leia sem depender da cor.

Recusado não é uma parada: um Chamado Recusado mostra o selo e o motivo, sem percurso.

## Princípios

1. **O status se lê sem ler.** Marcador com forma, cor e texto, na mesma posição em toda lista.
2. **Uma ação principal por tela**, em laranja. Todo o resto é contorno ou texto.
3. **Listas em vez de tabelas.** Uma linha de Chamado tem título, selo e uma frase de metadados. O mesmo desenho serve do celular ao monitor, sem rolagem lateral.
4. **O Time e o negócio veem a mesma tela**, com menos coisas para o negócio. Nada de "modo simplificado" com outro visual.
5. **Movimento só responde a ação:** mudança de cor em foco e ao passar o ponteiro, 150ms. Nada entra em cena sozinho. `prefers-reduced-motion` desliga o resto.
6. **Texto de interface em frases**, sem caixa alta, sem rótulo decorativo acima de títulos, sem sequências separadas por ponto mediano.

## O que mudou em relação ao MASTER

| MASTER | Plano | Motivo |
|---|---|---|
| Botão principal laranja `#EA580C` com texto preto | Laranja `#C2410C` com texto branco | Texto branco sobre `#EA580C` dá 3,6:1 e reprova no AA; preto sobre laranja pesa e destoa. `#C2410C` com branco dá 5,2:1. |
| Teal `#0D9488` como cor de texto e de botão | `#0F766E` para texto e links; `#0D9488` só em preenchimentos sem texto pequeno | `#0D9488` sobre branco dá 3,7:1. |
| Borda `#99F6E4` | Linha `#C7E7E1`; `#99F6E4` fica para seleção | A borda original compete com o conteúdo em listas densas. |
| Cartão com fundo `#F0FDFA`, sombra média e elevação ao passar o ponteiro | Cartão branco com linha, sem sombra; só cartões clicáveis reagem, mudando a borda | Cartão igual ao fundo some; sombra e deslocamento em tudo é o padrão genérico que o próprio MASTER proíbe ("layout-shifting hovers"). |
| Raio 8px em botões, 12px em cartões, 16px em modais | Mantido 8 e 12; não há modais | |
| Padrão de página "Product Demo + Features" | Não se aplica | É estrutura de página de divulgação; o Intervo é uma aplicação interna. |
| Animação de entrada ao rolar, com GSAP | Não se aplica | Ninguém rola uma landing aqui; adicionar uma biblioteca de animação para isso não se justifica. |
| Pesos 300 a 700 | 400, 500, 600 e 700 | Peso 300 em 14px perde legibilidade. |
| Ícones SVG, sem emoji | Sem ícones, salvo os marcadores de status (SVG) | Os rótulos em texto bastam; ícone sem rótulo é pior para o negócio. |

## Revisão contra o brief

- *Sóbrio e confiável:* uma família tipográfica, uma cor de marca, sem sombras nem gradientes. Confere.
- *Denso em informação:* listas de uma linha e meia por Chamado, coluna de 1152px, espaçamento base de 16px. Confere.
- *Status e Previsão muito legíveis:* o percurso e os selos; a Previsão é o primeiro dado depois do percurso. Confere.
- *Negócio não técnico:* a tela do negócio é a mesma do Time com menos itens; nenhum termo fora do glossário. Confere.
- *390 a 1440px:* listas em vez de tabelas, percurso vertical no celular, seções que quebram linha. A conferir nos screenshots da Etapa E.
- *Contraste AA:* ajustes de cor acima. A conferir na Etapa D.

O que revisei por parecer o padrão de qualquer ferramenta do gênero: a primeira versão tinha barra lateral escura com ícones e cartões de estatística no topo de cada tela. A barra lateral saiu porque há três destinos globais, e uma coluna fixa só roubaria largura do Quadro. Os cartões de estatística saíram porque ninguém pediu números: o negócio quer o status de um Chamado, e isso o percurso responde.

## Ajustes depois da crítica e das revisões

Registrados aqui para o plano continuar valendo como referência.

- **Previsão conforme o status.** Concluído mostra "Concluído em"; Recusado não mostra prazo; sem data, o texto explica quando ela aparece; Previsão passada com trabalho em aberto ganha o selo "Previsão vencida". Nas listas, a Previsão fica à direita, sob o selo.
- **Ações sem volta pedem um segundo clique.** Encerrar Sprint, arquivar Projeto, cancelar Item, desativar e desvincular pessoa: o primeiro clique mostra a consequência e os botões Confirmar (vermelho) e Voltar, no lugar, sem modal.
- **Quadro.** O movimento de todo dia é um botão ("Avançar para Em revisão"); as outras colunas ficam recolhidas em "Outra coluna".
- **Triagem.** O selo de cada linha é a urgência, que é o que distingue os Chamados ali.
- **Contorno de campo** `#5B918A` (3,6:1 sobre branco), separado da linha `#C7E7E1`, que continua nas divisórias.
- **Estados.** `loading.tsx` e `error.tsx` na área autenticada; botão mostra "Enviando…"; o navegador avisa ao sair com texto não enviado.

## Segunda direção: painel denso (pedido do usuário)

Depois de ver a primeira versão, o usuário a achou simplória e escolheu um painel denso com barra lateral. O que mudou em relação ao que este plano dizia acima:

- **Barra lateral escura** (`#134E4A`, 240px, fixa a partir de 1024px; faixa no topo no celular) com ícones, contagem da fila de Triagem e a pessoa conectada. Substitui a barra de topo clara.
- **Ícones** de desenho próprio (`src/componentes/icones.tsx`), traço único, na navegação e nas abas do Projeto. A regra "sem ícones" deixou de valer.
- **Página inicial com indicadores:** Chamados por status em todos os Projetos e, por Projeto, barra empilhada de status e progresso da Sprint ativa.
- **Faixa de status na lista de Chamados:** cada status com sua contagem filtra a lista com um clique.
- **Quadro:** cartões com etiqueta de tipo colorida, pontos, avatar com iniciais, e arrastar e soltar entre colunas (os botões continuam para teclado e toque).

