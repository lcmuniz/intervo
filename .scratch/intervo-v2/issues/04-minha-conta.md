# 04: Minha conta

**What to build:** Uma página "Minha conta", acessível pelo menu do usuário, onde qualquer pessoa logada corrige o nome de exibição e troca a senha informando a atual. A troca de senha encerra todas as outras sessões. A página fica pronta para receber preferências, como o resumo diário da fatia 15.

Especificação: `.scratch/intervo-v2/spec.md` (histórias 6 e 7; "Usuários").

**Blocked by:** nenhum

**Status:** done

- [x] Trocar a senha exige a senha atual correta; senha atual errada conta no limite de tentativas, se a fatia 01 já existir
- [x] Nova senha segue a mesma regra mínima da definição de senha
- [x] Após a troca, a sessão atual continua e as demais sessões do usuário são apagadas
- [x] Nome vazio é recusado; o novo nome aparece em comentários e na Linha do tempo
- [x] E-mail e papel não são editáveis aqui: só o Administrador muda esses dados

Notas da implementação:

- Página em `/conta`, aberta pelo nome da pessoa no menu.
- Senha atual errada conta no mesmo limite do login por pessoa. Como a pessoa já está logada, o bloqueio é dito com clareza.
