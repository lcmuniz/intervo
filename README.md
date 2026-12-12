# Intervo

Gestão do ciclo ágil de desenvolvimento, com um portal para a área de negócio abrir Chamados e acompanhá-los nas Sprints.

- Vocabulário do domínio: [`GLOSSARY.md`](GLOSSARY.md)
- Decisões: [`docs/adr/`](docs/adr)
- Especificação e tickets: [`.scratch/intervo-v1/`](.scratch/intervo-v1)

## Requisitos

- Node.js 22 ou mais recente
- pnpm
- Docker (para o PostgreSQL local)

## Subir localmente

```bash
cp .env.example .env   # ajuste ADMIN_EMAIL e ADMIN_SENHA
pnpm install
pnpm dev
```

`pnpm dev` sobe o PostgreSQL em contêiner (porta 5442), aplica as migrações, cria o Administrador inicial definido no `.env` se ele ainda não existir e inicia a aplicação em <http://localhost:3000>.

O Administrador inicial só é criado uma vez. Alterar `ADMIN_SENHA` depois não troca a senha de um usuário já existente.

### E-mail

Convites, redefinições de senha e avisos ao Solicitante (mudança de status do Chamado e Comentário público de outra pessoa) saem por e-mail. Uma falha no envio de um aviso não desfaz a operação: fica registrada no log do servidor. Em desenvolvimento, sem `SMTP_URL` no `.env`, o e-mail não é enviado: o texto, com o link, é impresso no terminal do servidor. Para enviar de verdade, defina `SMTP_URL`, `EMAIL_REMETENTE` e `APP_URL` (o endereço público usado nos links). Em produção, `SMTP_URL` é obrigatória.

### Anexos

Os arquivos anexados a Chamados e comentários ficam em `./dados/anexos` (configurável por `ANEXOS_DIR`), fora da pasta pública, e só são entregues pela rota `/anexos/[id]`, que confere o acesso. Tamanho máximo e tipos aceitos vêm de `ANEXOS_TAMANHO_MAXIMO_MB` e `ANEXOS_TIPOS`. Essa pasta precisa entrar no backup junto com o banco.

## Testes

```bash
pnpm test        # casos de uso contra um PostgreSQL real (banco intervo_teste, recriado a cada execução)
pnpm typecheck
pnpm lint
pnpm e2e         # dois percursos no navegador (Playwright), contra o banco intervo_e2e, recriado a cada execução
```

Na primeira vez, instale o navegador de teste com `pnpm exec playwright install chromium`.

`pnpm e2e` recria o banco, compila a aplicação e a sobe na porta 3211. As pessoas e os Projetos de que os percursos precisam estão em `e2e/dados.ts` e são criados por `scripts/preparar-e2e.mts`; todo o resto os próprios testes criam pela interface. As linhas "Falha ao notificar o Solicitante" que aparecem na saída são esperadas: nos testes não há servidor de e-mail.

## Banco de dados

O esquema fica em `src/db/esquema.ts`. Depois de alterá-lo:

```bash
pnpm db:gerar      # gera a migração SQL em drizzle/
pnpm db:preparar   # aplica as migrações pendentes
pnpm db:exemplo    # recria o banco intervo_exemplo com dados de exemplo (não toca no banco de desenvolvimento)
```

## Organização do código

- `src/casos-de-uso/`: a regra de negócio. Não depende do Next.js. Cada função recebe um `Contexto` (banco, relógio, envio de e-mail e armazenamento de anexos) e, quando há alguém autenticado, o usuário que age; é ali que se decide se ele pode. Erros esperados são `ErroDeNegocio`, com mensagem pronta para o usuário. É aqui que os testes atuam.
- `src/db/`: esquema e conexão.
- `src/servidor/`: ligação entre o Next.js e os casos de uso (sessão por cookie, contexto).
- `src/componentes/`: componentes de interface compartilhados.
- `src/app/`: páginas e ações de servidor. Autenticam, chamam um caso de uso e apresentam o resultado.
