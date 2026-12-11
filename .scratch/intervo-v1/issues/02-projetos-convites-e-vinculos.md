# 02: Projetos, convites e vínculos

**What to build:** O Administrador cria Projetos, convida pessoas definindo o papel (Administrador, Desenvolvedor ou Usuário de negócio) e as vincula a Projetos. O convidado define a própria senha a partir do link recebido e passa a ver apenas os Projetos aos quais está vinculado. Qualquer usuário redefine a senha por e-mail. Esta fatia introduz o envio de e-mail atrás de uma interface estreita, com implementação SMTP configurável e uma versão em memória para os testes.

Especificação: `.scratch/intervo-v1/spec.md` (histórias 1 a 11).

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] Administrador cria Projeto com nome e descrição, e o arquiva; Projeto arquivado sai das listas ativas e nada é apagado
- [ ] Administrador convida uma pessoa por e-mail escolhendo um dos três papéis; uma pessoa tem um único papel no sistema inteiro
- [ ] O convidado recebe e-mail com link, define a senha e entra; link expirado ou já usado é recusado
- [ ] Administrador vincula e desvincula Desenvolvedores e Usuários de negócio a Projetos
- [ ] Desenvolvedor e Usuário de negócio veem e acessam somente os Projetos aos quais estão vinculados; o Administrador vê todos
- [ ] Quem está vinculado a mais de um Projeto alterna entre eles
- [ ] Administrador desativa um usuário; o usuário desativado não entra, e seu histórico permanece
- [ ] Qualquer usuário redefine a senha por e-mail
- [ ] Somente o Administrador executa os casos de uso de gestão de usuários e Projetos; testes cobrem a recusa para os outros dois papéis
- [ ] Testes na camada de casos de uso usam o envio de e-mail em memória e conferem destinatário e link
