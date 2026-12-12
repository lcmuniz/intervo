# 01: Limite de tentativas no login e na redefinição de senha

**What to build:** Um mecanismo de limite de tentativas por chave, com janela deslizante, guardado no PostgreSQL e governado pelo relógio do `Contexto`. Primeiro uso: o login bloqueia temporariamente um e-mail ou uma origem depois de várias senhas erradas, e a redefinição de senha limita os pedidos por e-mail e por origem. A origem vem de `X-Forwarded-For` só quando `CONFIAR_NO_PROXY=true`.

Especificação: `.scratch/intervo-v2/spec.md` (histórias 1 e 2; "Limite de tentativas").

**Blocked by:** nenhum

**Status:** done

- [x] Tabela de tentativas com chave, instante e índice por chave; migração gerada com `pnpm db:gerar`
- [x] Função única de verificação e registro, usada pelos casos de uso e testada com o relógio avançado
- [x] Login: 5 erros em 15 min por pessoa (e-mail e username contam juntos) e 20 por origem bloqueiam; a mensagem é a mesma de senha errada e não revela se o e-mail existe
- [x] Login bem-sucedido zera o contador do e-mail
- [x] Redefinição: 3 por hora por e-mail e 10 por origem; acima disso, o pedido termina sem erro visível e sem e-mail
- [x] Limites configuráveis por variável de ambiente, documentados no `.env.example` e no README
- [x] Tentativas antigas são limpas de forma oportunista, sem job agendado
- [x] Remover os `shortcut:` de `src/casos-de-uso/acesso.ts` e de `src/casos-de-uso/usuarios.ts`

Notas da implementação:

- O Next.js não dá acesso ao endereço da conexão. A origem só existe atrás de um proxy, com `CONFIAR_NO_PROXY=true`, e usa a última entrada do `X-Forwarded-For`. Sem proxy, vale só o limite por pessoa.
- As janelas são fixas (15 min no login, 1 h na redefinição). Só os máximos são configuráveis.
- O bloqueio por pessoa permite que alguém trave de propósito a conta de outra por 15 minutos. É o custo aceito de não revelar quais contas existem.
