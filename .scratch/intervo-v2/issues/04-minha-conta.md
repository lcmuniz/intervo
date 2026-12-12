# 04: Minha conta

**What to build:** Uma página "Minha conta", acessível pelo menu do usuário, onde qualquer pessoa logada corrige o nome de exibição e troca a senha informando a atual. A troca de senha encerra todas as outras sessões. A página fica pronta para receber preferências, como o resumo diário da fatia 15.

Especificação: `.scratch/intervo-v2/spec.md` (histórias 6 e 7; "Usuários").

**Blocked by:** nenhum

**Status:** todo

- [ ] Trocar a senha exige a senha atual correta; senha atual errada conta no limite de tentativas, se a fatia 01 já existir
- [ ] Nova senha segue a mesma regra mínima da definição de senha
- [ ] Após a troca, a sessão atual continua e as demais sessões do usuário são apagadas
- [ ] Nome vazio é recusado; o novo nome aparece em comentários e na Linha do tempo
- [ ] E-mail e papel não são editáveis aqui: só o Administrador muda esses dados
