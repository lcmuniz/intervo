# 14: Notas da Sprint

**What to build:** Ao encerrar uma Sprint, o sistema monta um resumo em linguagem de negócio com os Chamados que chegaram a Em homologação ou Concluído naquela Sprint. O resumo aparece na página da Sprint, já visível ao negócio, e vai por e-mail aos Usuários de negócio vinculados ao Projeto.

Especificação: `.scratch/intervo-v2/spec.md` (história 19; "Notas da Sprint").

**Blocked by:** nenhum

**Status:** todo

- [ ] Lista de Chamados com número e título, sem Itens e sem jargão técnico
- [ ] Sprint sem Chamado entregue não envia e-mail
- [ ] Falha de envio não desfaz o encerramento e fica no log, como nos demais avisos
- [ ] O conteúdo é calculado a partir dos eventos de status gravados durante a Sprint, não reconstruído depois
- [ ] Atualizar `GLOSSARY.md` com Notas da Sprint
