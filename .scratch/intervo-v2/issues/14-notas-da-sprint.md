# 14: Notas da Sprint

**What to build:** Ao encerrar uma Sprint, o sistema monta um resumo em linguagem de negócio com os Chamados que chegaram a Em homologação ou Concluído naquela Sprint. O resumo aparece na página da Sprint, já visível ao negócio, e vai por e-mail aos Usuários de negócio vinculados ao Projeto.

Especificação: `.scratch/intervo-v2/spec.md` (história 19; "Notas da Sprint").

**Blocked by:** nenhum

**Status:** done

- [x] Lista de Chamados com número e título, sem Itens e sem jargão técnico
- [x] Sprint sem Chamado entregue não envia e-mail
- [x] Falha de envio não desfaz o encerramento e fica no log, como nos demais avisos
- [x] O conteúdo é calculado a partir dos eventos de status gravados durante a Sprint, não reconstruído depois
- [x] Atualizar `GLOSSARY.md` com Notas da Sprint

## Notas da implementação

- Colunas `sprints.iniciada_em` e `sprints.entregues` (jsonb) na migração `0025`. `iniciarSprint` grava o início; Sprints ativas antes da migração usam `criado_em` como início da janela.
- No encerramento, dentro da mesma transação e antes de os Itens pendentes voltarem ao Backlog, entram nas Notas os Chamados com Item não cancelado na Sprint e com evento de status para Em homologação ou Concluído desde o início dela. A lista é gravada com número e título do momento.
- `notificarNotasDaSprint` envia o e-mail aos Usuários de negócio ativos vinculados, depois da transação. Lista vazia não envia nada; cada falha fica no log sem impedir os outros envios.
- As Notas aparecem no Progresso, que o negócio já vê, em cada Sprint encerrada. Sprints encerradas antes da migração não têm Notas.
