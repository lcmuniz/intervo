# 03: Metas de atendimento

**What to build:** Cada Projeto define, por Urgência, as horas até a primeira resposta e até a entrega. Um comando agendado avisa os Gerentes quando um Chamado chega a 80% da meta e quando estoura. O negócio vê "dentro do prazo" ou "fora do prazo".

Especificação: `.scratch/intervo-v3/spec.md` (histórias 5, 6 e 7; "Metas de atendimento").

**Blocked by:** nenhum

**Status:** done

- [x] Horas corridas; padrões Alta 4h/72h, Média 24h/240h, Baixa 72h/720h
- [x] Metas por Projeto e Urgência em Configurações, ao lado dos limites de Chamado parado
- [x] Primeira resposta: primeiro Comentário público do Time ou saída de Recebido/Aberto, o que vier antes
- [x] Entrega: chegada a Em homologação; a reprovação reinicia a contagem de entrega; Recusado e Cancelado encerram
- [x] Tipos `meta_perto` e `meta_estourada` em `tipoDeNotificacao`, para os Gerentes do Projeto e no Resumo diário
- [x] Comando agendado com marcador, sem aviso repetido mesmo com duas execuções simultâneas
- [x] Selo "fora do prazo" no Chamado e filtro na lista
- [x] Atualizar `GLOSSARY.md` com Meta de atendimento

## Notas da implementação

- As metas ficam em seis colunas de `projetos`. A avaliação é calculada na leitura, a partir dos eventos de status e do primeiro comentário público do Time; só os avisos são gravados.
- `avisos_de_meta` tem chave em Chamado, meta, nível e início da contagem. O `on conflict do nothing` impede aviso repetido, até com execuções simultâneas. Uma reprovação abre uma contagem nova e pode avisar de novo.
- O aviso sai em nome do usuário de sistema "Intervo" (`usuarioDoSistema`, a mesma ideia do usuário da Integração com Git).
- Recusado e Cancelado sem meta cumprida não contam: a meta some em vez de ficar estourada.
- O filtro "Prazo" da lista (`prazo=fora`) vale para todos; as opções "perto" e "estourada" são só do Time e servem ao Painel do gestor. O CSV exportado respeita o filtro.
- Comando: `pnpm metas` (`scripts/metas.mts`), de hora em hora no cron; veja o README.
