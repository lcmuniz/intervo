# 12: Notificações por e-mail

**What to build:** O Solicitante recebe um e-mail, com link direto para o Chamado, quando o Status do chamado muda (por Triagem, Reabertura ou derivação a partir dos Itens) e quando outra pessoa publica um Comentário público no Chamado. Comentários internos nunca geram e-mail. Usa a interface de envio de e-mail criada na fatia de convites.

Especificação: `.scratch/intervo-v1/spec.md` (histórias 68 a 71).

**Blocked by:** 05, 08

**Status:** ready-for-agent

- [ ] Mudança de Status do chamado envia e-mail ao Solicitante, informando o status anterior e o novo
- [ ] A notificação cobre mudanças manuais (aceite, Recusa, com o motivo) e mudanças derivadas dos Itens
- [ ] Comentário público de outra pessoa envia e-mail ao Solicitante; comentário do próprio Solicitante não envia
- [ ] Comentário interno nunca envia e-mail nem aparece em qualquer e-mail; um teste cobre isso
- [ ] Todo e-mail traz link direto para o Chamado
- [ ] Solicitante desativado não recebe e-mail
- [ ] Falha no envio não desfaz a operação que a originou e fica registrada para diagnóstico
- [ ] Testes na camada de casos de uso usam o envio em memória e conferem destinatário, assunto e link
- [ ] E-mails em português do Brasil
