# 03: Metas de atendimento

**What to build:** Cada Projeto define, por Urgência, as horas até a primeira resposta e até a entrega. Um comando agendado avisa os Gerentes quando um Chamado chega a 80% da meta e quando estoura. O negócio vê "dentro do prazo" ou "fora do prazo".

Especificação: `.scratch/intervo-v3/spec.md` (histórias 5, 6 e 7; "Metas de atendimento").

**Blocked by:** nenhum

**Status:** todo

- [ ] Horas corridas; padrões Alta 4h/72h, Média 24h/240h, Baixa 72h/720h
- [ ] Metas por Projeto e Urgência em Configurações, ao lado dos limites de Chamado parado
- [ ] Primeira resposta: primeiro Comentário público do Time ou saída de Recebido/Aberto, o que vier antes
- [ ] Entrega: chegada a Em homologação; a reprovação reinicia a contagem de entrega; Recusado e Cancelado encerram
- [ ] Tipos `meta_perto` e `meta_estourada` em `tipoDeNotificacao`, para os Gerentes do Projeto e no Resumo diário
- [ ] Comando agendado com marcador, sem aviso repetido mesmo com duas execuções simultâneas
- [ ] Selo "fora do prazo" no Chamado e filtro na lista
- [ ] Atualizar `GLOSSARY.md` com Meta de atendimento
