# 02: Verificação em duas etapas

**What to build:** Administrador e Gerente protegem o login com TOTP de aplicativo autenticador e recebem códigos de recuperação. O login com senha certa pede o código antes de criar a sessão.

Especificação: `.scratch/intervo-v3/spec.md` (histórias 3 e 4; "Verificação em duas etapas").

**Blocked by:** nenhum

**Status:** todo

- [ ] Obrigatória para Administrador e Gerente (login leva à ativação); opcional para os demais
- [ ] Ativação em Minha conta com QR code e confirmação de um código
- [ ] Segredo cifrado com chave do ambiente; dez códigos de recuperação guardados como hash, de uso único
- [ ] Etapa intermediária no login; a sessão só nasce depois do código
- [ ] Códigos errados contam no limite de tentativas existente
- [ ] Administrador redefine a verificação de outra pessoa, que é avisada por e-mail
- [ ] e2e: ativar, entrar com código, entrar com código de recuperação
- [ ] Atualizar `GLOSSARY.md` com Verificação em duas etapas
