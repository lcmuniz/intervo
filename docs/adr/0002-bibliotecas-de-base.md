# Bibliotecas de base: Drizzle, autenticação própria e Playwright

A especificação deixou três escolhas em aberto para a primeira fatia. Decidimos:

- **Acesso ao banco: Drizzle ORM com o driver `pg`.** O esquema fica em TypeScript, as migrações são arquivos SQL gerados e versionados, e as consultas continuam próximas do SQL. Os testes da camada de casos de uso rodam contra um PostgreSQL real, então não precisamos de uma abstração que simule o banco.
- **Autenticação: implementação própria, sem biblioteca.** Senhas com `scrypt` e sessões com token aleatório, ambos do `node:crypto`; o banco guarda apenas o hash do token. A sessão vive no banco e chega ao navegador em um cookie `httpOnly`.
- **Testes de ponta a ponta: Playwright**, com dois percursos em `e2e/`.
- Testes da camada de casos de uso: Vitest.
- **Envio de e-mail: Nodemailer por SMTP**, atrás da interface `Correio`. Falar SMTP à mão não compensa, e SMTP não prende o sistema a um provedor.

## Considered Options

- **Biblioteca de autenticação (Better Auth, Auth.js)**: entrega login social, verificação de e-mail e gestão de sessão prontos. Rejeitada porque o sistema só tem e-mail e senha, usuários entram apenas por convite do Administrador e a regra de negócio precisa ficar em casos de uso independentes do Next.js e testáveis com um banco real. Uma biblioteca traria seu próprio esquema de tabelas e seu próprio fluxo de cadastro, que teríamos de contornar.
- **Sessão em cookie assinado, sem tabela**: dispensa consulta ao banco por requisição, mas não permite encerrar uma sessão pelo servidor nem derrubar as sessões de um usuário desativado.
- **Prisma**: gera um cliente e exige um passo de geração a cada mudança de esquema; não traz ganho aqui sobre o Drizzle.

## Consequences

- Convite e redefinição de senha serão construídos sobre o mesmo mecanismo de token com hash.
- O limite de tentativas de login e de redefinição de senha veio depois, na v2 (`src/casos-de-uso/tentativas.ts`), com contagem no banco por pessoa e por origem.
- Se um dia for preciso login social ou autenticação em dois fatores, a escolha deve ser revista em vez de estendida à mão.
