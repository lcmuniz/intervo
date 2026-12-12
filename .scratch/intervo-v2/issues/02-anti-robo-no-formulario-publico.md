# 02: Proteção anti-robô no formulário público

**What to build:** O formulário público de abertura de Chamado (`/abrir-chamado`) passa a recusar envios automatizados sem captcha de terceiros: um campo isca invisível, um tempo mínimo de preenchimento assinado no formulário e o limite de tentativas da fatia 01 por origem e por e-mail. Um envio com cara de robô responde como sucesso e não grava nada. O envio acima do limite é recusado com mensagem explícita.

Especificação: `.scratch/intervo-v2/spec.md` (história 3; "Anti-robô no formulário público").

**Blocked by:** 01

**Status:** done

- [x] Campo isca preenchido: resposta de sucesso, nenhum Chamado, usuário externo ou e-mail criado
- [x] Envio mais rápido que o tempo mínimo (padrão 3 s) é tratado igual; o carimbo de tempo é assinado e não pode ser forjado
- [x] Limite de 5 envios por hora por origem e 3 por hora por e-mail, configuráveis; acima dele, recusa com mensagem clara
- [x] O campo isca fica fora da árvore de acessibilidade e da navegação por teclado
- [x] Os anexos de um envio reprovado não são gravados no disco
- [x] Remover o `shortcut:` de `src/casos-de-uso/chamado-externo.ts`

Notas da implementação:

- O carimbo é assinado com HMAC e `SEGREDO_DA_APLICACAO`, obrigatória em produção. Ele vale de 3 s a 24 h depois de entregue.
- O limite de envios recusa com aviso, e não com sucesso falso: quem bate nele pode ser uma pessoa, por exemplo várias pessoas atrás do mesmo endereço.
- Envio recusado por dados inválidos não conta para o limite.
- `e2e/formulario-publico.spec.ts` prova que a proteção não barra uma pessoa.
