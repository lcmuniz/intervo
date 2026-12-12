# 02: Verificação em duas etapas

**What to build:** Administrador e Gerente protegem o login com TOTP de aplicativo autenticador e recebem códigos de recuperação. O login com senha certa pede o código antes de criar a sessão.

Especificação: `.scratch/intervo-v3/spec.md` (histórias 3 e 4; "Verificação em duas etapas").

**Blocked by:** nenhum

**Status:** done

- [x] Obrigatória para Administrador e Gerente (login leva à ativação); opcional para os demais
- [x] Ativação em Minha conta com QR code e confirmação de um código
- [x] Segredo cifrado com chave do ambiente; dez códigos de recuperação guardados como hash, de uso único
- [x] Etapa intermediária no login; a sessão só nasce depois do código
- [x] Códigos errados contam no limite de tentativas existente
- [x] Administrador redefine a verificação de outra pessoa, que é avisada por e-mail
- [x] e2e: ativar, entrar com código, entrar com código de recuperação
- [x] Atualizar `GLOSSARY.md` com Verificação em duas etapas

## Notas da implementação

- TOTP (RFC 6238, SHA-1, 30 s, 6 dígitos) com `node:crypto`, sem dependência: `codigoTotp`, `paraBase32`, `deBase32`, `cifrar` e `decifrar` em `segredos.ts`, com os vetores da RFC no teste. Só o QR code usa biblioteca (`qrcode`, como data URL gerada no servidor).
- O segredo vai cifrado com AES-256-GCM, com chave derivada de `SEGREDO_DA_APLICACAO`, que entrou no `Contexto` como `segredoDaAplicacao`. Trocar essa variável invalida as duas etapas de todo mundo.
- Colunas novas em `usuarios` e `sessoes` e tabela `codigos_de_recuperacao` (migração `0030`). A senha certa de quem tem a verificação cria uma sessão `aguardaCodigo` de 10 minutos, que `usuarioDaSessao` ignora; `confirmarLoginComCodigo` a troca por uma sessão completa.
- O código do aplicativo aceita o passo atual e os vizinhos, e não vale duas vezes (`ultimoPassoDuasEtapas`). Códigos errados contam numa chave própria (`duas-etapas:<id>`), com o limite do login por pessoa: acertar a senha de novo não zera essas tentativas.
- A obrigatoriedade fica em `exigirUsuario`: Administrador ou Gerente sem a verificação ativa é levado a `/duas-etapas`, que usa `usuarioAtual` para não entrar em laço.
- Desativar pede um código válido e só vale para quem não é obrigado. O Administrador redefine pela lista de Usuários: apaga segredo e códigos, encerra as sessões e avisa por e-mail.
- e2e: o preparo ativa as duas etapas do Administrador e grava uma sessão pronta em `dados/e2e/sessao-do-admin`, usada por `entrarComo`. `e2e/duas-etapas.spec.ts` cobre ativar, entrar com código de recuperação e desativar.
- O banco de exemplo (`pnpm db:exemplo`) agora pede a ativação no primeiro login da Administradora.
