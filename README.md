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

A busca de texto completo usa a extensão `unaccent` do PostgreSQL, que vem no pacote contrib (a imagem oficial do Docker já traz). A migração a cria com `CREATE EXTENSION IF NOT EXISTS`. Num banco gerenciado, o usuário das migrações precisa ter permissão para criar a extensão, ou ela precisa ser criada antes.

O Administrador inicial só é criado uma vez. Alterar `ADMIN_SENHA` depois não troca a senha de um usuário já existente.

### E-mail

Convites, redefinições de senha e avisos ao Solicitante (mudança de status do Chamado e Comentário público de outra pessoa) saem por e-mail. Uma falha no envio de um aviso não desfaz a operação: fica registrada no log do servidor. Em desenvolvimento, sem `SMTP_URL` no `.env`, o e-mail não é enviado: o texto, com o link, é impresso no terminal do servidor. Para enviar de verdade, defina `SMTP_URL`, `EMAIL_REMETENTE` e `APP_URL` (o endereço público usado nos links). Em produção, `SMTP_URL` é obrigatória.

### Anexos

Os arquivos anexados a Chamados e comentários ficam em `./dados/anexos` (configurável por `ANEXOS_DIR`), fora da pasta pública, e só são entregues pela rota `/anexos/[id]`, que confere o acesso. Tamanho máximo e tipos aceitos vêm de `ANEXOS_TAMANHO_MAXIMO_MB` e `ANEXOS_TIPOS`. Essa pasta precisa entrar no backup junto com o banco.

### Limite de tentativas

O login bloqueia por 15 minutos uma pessoa depois de 5 senhas erradas, e uma origem depois de 20. A redefinição de senha aceita 3 pedidos por hora por pessoa e 10 por origem. Acima do limite, o login responde com o mesmo erro de senha errada e a redefinição termina sem enviar nada. Os números são ajustáveis pelas variáveis `LIMITE_*` do `.env.example`.

O formulário público de Chamado aceita 3 envios por hora por e-mail e 5 por origem, e acima disso recusa com uma mensagem clara. Ele também descarta, sem gravar nada e com aparência de sucesso, o envio que preenche o campo isca escondido ou que chega menos de 3 segundos depois de o formulário ser entregue. Esse tempo vem de um carimbo assinado com `SEGREDO_DA_APLICACAO`, obrigatória em produção (gere com `openssl rand -base64 32`). Trocar o segredo invalida os formulários abertos naquele momento.

O Next.js não expõe o endereço da conexão. O limite por origem só funciona atrás de um proxy reverso que acrescenta o endereço do cliente ao `X-Forwarded-For`, com `CONFIAR_NO_PROXY=true`. Sem proxy, não ative essa variável: o cabeçalho viria do próprio cliente e poderia ser forjado. Nesse caso vale apenas o limite por pessoa.

### Backup e restauração

`scripts/backup.sh` roda no servidor, na pasta do projeto, contra o `docker-compose.prod.yml`. Ele grava em `./backups` (ou em `BACKUP_DIR`) um dump do banco e um `tar.gz` da pasta de anexos, com a mesma data no nome, e mantém os 14 mais recentes (ou `BACKUP_RETENCAO`). O banco é copiado antes dos anexos: como anexos nunca são apagados, todo anexo que o dump conhece já está no tar. Se qualquer etapa falhar, o script termina com erro, não deixa arquivo pela metade e não apaga backups antigos.

Agendamento diário às 3h, no cron do servidor (`crontab -e`):

```cron
0 3 * * * cd /caminho/do/intervo && ./scripts/backup.sh >> backups/backup.log 2>&1
```

Copie a pasta `backups` para fora do servidor: um backup no mesmo disco não protege contra a perda do disco.

Para restaurar, escolha o par de arquivos com a mesma data (`intervo_<data>.dump` e `intervo_<data>_anexos.tar.gz`) e rode, na pasta do projeto:

```bash
docker compose -f docker-compose.prod.yml up -d --wait banco
docker compose -f docker-compose.prod.yml stop app
docker compose -f docker-compose.prod.yml exec -T banco \
  pg_restore -U intervo -d intervo --clean --if-exists --no-owner < backups/intervo_<data>.dump
docker compose -f docker-compose.prod.yml run --rm --no-deps -T app \
  sh -c 'rm -rf /app/dados/anexos/* && tar -C /app/dados -xzf -' < backups/intervo_<data>_anexos.tar.gz
docker compose -f docker-compose.prod.yml up -d
```

A restauração substitui o banco e os anexos atuais pelos do backup. Esse procedimento foi ensaiado numa pilha de produção isolada.

### Resumo diário

`scripts/resumo-diario.mts` envia a cada pessoa do Time (Administrador, Gerente e Desenvolvedor) um e-mail com as notificações não lidas criadas desde o resumo anterior. Quem não tem nada novo não recebe, e rodar duas vezes seguidas não repete envios. Cada pessoa pode desligar o resumo em Minha conta. O envio depende do SMTP configurado em [E-mail](#e-mail).

Agendamento diário às 7h, no cron do servidor (`crontab -e`). O horário segue o fuso do servidor:

```cron
0 7 * * * cd /caminho/do/intervo && docker compose -f docker-compose.prod.yml exec -T app ./node_modules/.bin/tsx --conditions=react-server scripts/resumo-diario.mts >> backups/resumo-diario.log 2>&1
```

Em desenvolvimento, `pnpm resumo-diario` lê o `.env` e imprime os e-mails no terminal quando `SMTP_URL` não está definida.

### Metas de atendimento

`scripts/metas.mts` procura Chamados que chegaram a 80% de uma Meta de atendimento ou passaram dela e notifica os Gerentes do Projeto. Cada Chamado gera no máximo um aviso de "perto" e um de "estourada" por meta e por contagem. Rodar duas vezes, até ao mesmo tempo, não repete avisos. As notificações entram também no Resumo diário.

Agendamento de hora em hora, no cron do servidor (`crontab -e`):

```cron
0 * * * * cd /caminho/do/intervo && docker compose -f docker-compose.prod.yml exec -T app ./node_modules/.bin/tsx --conditions=react-server scripts/metas.mts >> backups/metas.log 2>&1
```

Em desenvolvimento, `pnpm metas` lê o `.env`.

### Integração com Git

Em Configurações do Projeto, o Gerente liga a integração e recebe o endereço do webhook e o segredo. No GitHub, crie um webhook do repositório com esse endereço, conteúdo `application/json`, o segredo em Secret e o evento Pull requests. No GitLab, use o segredo em Secret token e marque Merge request events. O endereço precisa ser alcançável pelo provedor: `APP_URL` deve ser o endereço público.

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
