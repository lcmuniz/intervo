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

### Login pelo Keycloak

Com `KEYCLOAK_URL` (o endereço do realm, como `https://keycloak.exemplo.com/realms/meu-realm`), `KEYCLOAK_CLIENT_ID` e `KEYCLOAK_CLIENT_SECRET`, o login passa a ser pelo Keycloak e tudo o que envolve senha no Intervo fica desligado. Sem `KEYCLOAK_URL`, o login é por e-mail e senha.

O Keycloak só autentica. A pessoa precisa já estar cadastrada no Intervo com o mesmo e-mail, e papel, situação e vínculos com Projetos vêm do Intervo; nenhuma conta é criada no login. Antes de ligar, confira que o e-mail do Administrador (`ADMIN_EMAIL`, na primeira subida) é o da conta dele no Keycloak, senão ninguém administra o sistema.

No Keycloak, crie um cliente OpenID Connect com:

- **Client authentication** ligado e **Standard flow** ativo;
- **Valid redirect URIs**: `<APP_URL>/entrar/keycloak`;
- **Valid post logout redirect URIs**: `<APP_URL>/entrar`.

O e-mail precisa estar verificado no Keycloak (`email_verified`); sem isso o Intervo recusa a entrada. Com usuários vindos de LDAP, ligue **Trust Email** na federação. Desativar alguém só no Keycloak impede novos logins, mas não encerra a sessão aberta no Intervo, que dura até 7 dias: desative a pessoa também no Intervo.

### E-mail

Convites, redefinições de senha e avisos ao Solicitante (mudança de status do Chamado e Comentário público de outra pessoa) saem por e-mail. Uma falha no envio de um aviso não desfaz a operação: fica registrada no log do servidor. Em desenvolvimento, sem `SMTP_URL` no `.env`, o e-mail não é enviado: o texto, com o link, é impresso no terminal do servidor. Para enviar de verdade, defina `SMTP_URL`, `EMAIL_REMETENTE` e `APP_URL` (o endereço público usado nos links). Em produção, `SMTP_URL` é obrigatória.

### Anexos

Os arquivos anexados a Chamados e comentários ficam em `./dados/anexos` (configurável por `ANEXOS_DIR`), fora da pasta pública, e só são entregues pela rota `/anexos/[id]`, que confere o acesso. Tamanho máximo e tipos aceitos vêm de `ANEXOS_TAMANHO_MAXIMO_MB` e `ANEXOS_TIPOS`. Essa pasta precisa entrar no backup junto com o banco.

Os anexos também podem ficar num bucket compatível com S3 (AWS S3, Cloudflare R2, RustFS e outros). Para isso, defina `ANEXOS_S3_BUCKET`, as credenciais `AWS_ACCESS_KEY_ID` e `AWS_SECRET_ACCESS_KEY` e, para serviços que não são a AWS, `ANEXOS_S3_ENDPOINT`. A região vem de `ANEXOS_S3_REGIAO` e, sem ela, vale `us-east-1`. Sem `ANEXOS_S3_BUCKET`, vale a pasta no disco. O bucket deve ser privado. Os anexos continuam saindo só pela rota `/anexos/[id]`, que lê o objeto no servidor; nenhuma URL do bucket chega ao navegador. Um anexo nunca é sobrescrito: a gravação pede ao bucket que recuse uma chave que já existe.

Para mudar um servidor que já tem anexos no disco:

1. Crie o bucket e defina as variáveis acima no `.env`.
2. Rode `pnpm anexos-para-s3` (em produção, `docker compose -f docker-compose.prod.yml exec -T app ./node_modules/.bin/tsx --conditions=react-server scripts/anexos-para-s3.mts`). O comando copia cada arquivo da pasta para o bucket, pula o que já está lá e não apaga nada do disco.
3. Reinicie a aplicação para ela passar a usar o bucket.
4. Rode o comando de novo, para levar os anexos enviados entre o passo 2 e o reinício.

Para testar com um S3 local, `docker compose --profile s3 up -d` sobe o RustFS em `http://127.0.0.1:9010`, com a chave `intervo` e o segredo `intervo-s3-local`. Crie o bucket pelo console do RustFS ou por qualquer cliente S3. O teste do adaptador roda com `ANEXOS_S3_ENDPOINT_DE_TESTE=http://127.0.0.1:9010 AWS_ACCESS_KEY_ID=intervo AWS_SECRET_ACCESS_KEY=intervo-s3-local pnpm test` e cria sozinho o bucket `intervo-teste`.

### Limite de tentativas

O login bloqueia por 15 minutos uma pessoa depois de 5 senhas erradas, e uma origem depois de 20. Definir a senha pelo link do e-mail desfaz o bloqueio da pessoa. A redefinição de senha aceita 3 pedidos por hora por pessoa e 10 por origem. Acima do limite, o login responde com o mesmo erro de senha errada e a redefinição termina sem enviar nada. Os números são ajustáveis pelas variáveis `LIMITE_*` do `.env.example`.

O formulário público de Chamado aceita 3 envios por hora por e-mail e 5 por origem, e acima disso recusa com uma mensagem clara. Ele também descarta, sem gravar nada e com aparência de sucesso, o envio que preenche o campo isca escondido ou que chega menos de 3 segundos depois de o formulário ser entregue. Esse tempo vem de um carimbo assinado com `SEGREDO_DA_APLICACAO`, obrigatória em produção (gere com `openssl rand -base64 32`). Trocar o segredo invalida os formulários abertos naquele momento.

O Next.js não expõe o endereço da conexão. O limite por origem só funciona atrás de um proxy reverso que acrescenta o endereço do cliente ao `X-Forwarded-For`, com `CONFIAR_NO_PROXY=true`. Sem proxy, não ative essa variável: o cabeçalho viria do próprio cliente e poderia ser forjado. Nesse caso vale apenas o limite por pessoa.

### Backup e restauração

`scripts/backup.sh` roda no servidor, na pasta do projeto, contra o `docker-compose.prod.yml`. Ele grava em `./backups` (ou em `BACKUP_DIR`) um dump do banco e um `tar.gz` da pasta de anexos, com a mesma data no nome, e mantém os 14 mais recentes (ou `BACKUP_RETENCAO`). O banco é copiado antes dos anexos: como anexos nunca são apagados, todo anexo que o dump conhece já está no tar. Se qualquer etapa falhar, o script termina com erro, não deixa arquivo pela metade e não apaga backups antigos.

Agendamento diário às 3h, no cron do servidor (`crontab -e`):

```cron
0 3 * * * cd /caminho/do/intervo && ./scripts/backup.sh >> backups/backup.log 2>&1
```

Copie a pasta `backups` para fora do servidor: um backup no mesmo disco não protege contra a perda do disco.

Com os anexos num bucket, rode o script com `ANEXOS_S3_BUCKET` definida no ambiente do cron. Assim ele grava só o dump do banco e pula o `tar.gz`. Os anexos ficam a cargo do bucket: ative o versionamento dele, ou a replicação para outra região. Se preferir uma cópia fora do provedor, espelhe o bucket com `aws s3 sync s3://<bucket> <pasta>` (ou o equivalente do serviço). Como anexos nunca são apagados nem alterados, o espelho só cresce, e o dump continua consistente com ele, desde que o espelho rode depois do dump. Na restauração, restaure o dump como abaixo e pule o passo do `tar`: os objetos já estão no bucket.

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

### Automações

Em Configurações do Projeto, o Gerente liga regras de um catálogo fixo e ajusta os parâmetros. A única regra por enquanto é Lembrar homologação: quando um Chamado passa N dias Em homologação (padrão 3), os Usuários de negócio ativos do Projeto recebem um e-mail com o link para aceitar ou reprovar. O lembrete sai uma vez por passagem e fica na Linha do tempo; se o Chamado for reprovado e voltar, a nova passagem ganha novo lembrete.

`scripts/automacoes.mts` roda as regras ligadas. Rodar duas vezes, até ao mesmo tempo, não repete lembretes. Agendamento de hora em hora, no cron do servidor (`crontab -e`):

```cron
30 * * * * cd /caminho/do/intervo && docker compose -f docker-compose.prod.yml exec -T app ./node_modules/.bin/tsx --conditions=react-server scripts/automacoes.mts >> backups/automacoes.log 2>&1
```

Em desenvolvimento, `pnpm automacoes` lê o `.env`.

### Webhooks de saída

Em Configurações do Projeto, o Gerente cadastra URLs que recebem um POST em JSON quando um Chamado é aberto e quando muda de status. Cada URL tem o seu segredo, e o cabeçalho `X-Intervo-Assinatura: sha256=<hex>` traz o HMAC-SHA256 do corpo com ele. `X-Intervo-Evento` diz o evento e `X-Intervo-Entrega` identifica a Entrega, igual em todas as tentativas, para o receptor descartar repetidas.

A URL precisa ser `https` e não pode apontar para a rede interna: o nome é resolvido a cada envio, e loopback, rede privada e link local são recusados. Redirecionamentos não são seguidos. Em desenvolvimento, `WEBHOOKS_PERMITIR_REDE_LOCAL=1` libera `http` e a rede local.

`scripts/webhooks.mts` envia as Entregas pendentes. Resposta 2xx é sucesso; qualquer outra coisa agenda nova tentativa em 1 minuto, 5 minutos, 30 minutos, 2 horas, 6 horas e 12 horas. Depois da sétima falha a Entrega desiste. Rodar duas vezes ao mesmo tempo não envia a mesma Entrega duas vezes. Entregas com mais de 30 dias são apagadas.

Agendamento a cada minuto, no cron do servidor (`crontab -e`):

```cron
* * * * * cd /caminho/do/intervo && docker compose -f docker-compose.prod.yml exec -T app ./node_modules/.bin/tsx --conditions=react-server scripts/webhooks.mts >> backups/webhooks.log 2>&1
```

Em desenvolvimento, `pnpm webhooks` lê o `.env`.

### Integração com Git

Em Configurações do Projeto, o Gerente liga a integração e recebe o endereço do webhook e o segredo. No GitHub, crie um webhook do repositório com esse endereço, conteúdo `application/json`, o segredo em Secret e o evento Pull requests. No GitLab, use o segredo em Secret token e marque Merge request events. O endereço precisa ser alcançável pelo provedor: `APP_URL` deve ser o endereço público.

### API

Outros sistemas consultam e abrem Chamados por `/api/v1`, com tokens pessoais criados em Minha conta. As rotas, os escopos e os códigos de resposta estão em [docs/api.md](docs/api.md).

### Ajuda

O botão "Ajuda desta tela" mostra o tópico da tela atual para o papel da pessoa; `/ajuda` reúne os tópicos no guia de cada papel. Os textos estão em `src/ajuda/topicos.ts`, e a tela de cada tópico em `src/ajuda/da-tela.ts`. Ao mudar uma tela, revise o texto e refaça as imagens:

```bash
pnpm ajuda:capturas    # recria o banco intervo_exemplo e regrava public/ajuda/*.png
```

### Cadastro público e Teste grátis

Com `CADASTRO_PUBLICO=true`, qualquer pessoa cria a própria Organização em `/criar-conta` e entra como Administrador dela, com 14 dias de Teste grátis. Sem a variável, `/criar-conta` dá 404. Não vale junto com o Keycloak. Quem cria a conta só convida outras pessoas depois de confirmar o e-mail pelo link enviado. Cada Organização tem o seu formulário público em `/o/<slug>/abrir-chamado`. O antigo `/abrir-chamado` só funciona enquanto a instalação tem uma Organização só.

`scripts/teste-gratis.mts` avisa os Administradores por e-mail 3 dias antes do fim do teste e, quando o teste vence, suspende a Organização e avisa de novo. O mesmo script suspende as Organizações com fatura vencida há mais de 7 dias. Cada aviso sai uma vez, mesmo rodando o script várias vezes. Agendamento de hora em hora, no cron do servidor (`crontab -e`):

```cron
15 * * * * cd /caminho/do/intervo && docker compose -f docker-compose.prod.yml exec -T app ./node_modules/.bin/tsx --conditions=react-server scripts/teste-gratis.mts >> backups/teste-gratis.log 2>&1
```

Em desenvolvimento, `pnpm teste-gratis` lê o `.env`.

#### Assinatura pelo Asaas

Com `ASAAS_API_KEY`, o Administrador escolhe um Plano em `/assinatura` e paga por Pix, boleto ou cartão na página do Asaas. `ASAAS_URL` aponta para o sandbox (padrão, `https://api-sandbox.asaas.com/v3`) ou para a produção (`https://api.asaas.com/v3`). No painel do Asaas, cadastre o webhook `https://<endereço>/webhooks/asaas` com o mesmo token de `ASAAS_WEBHOOK_TOKEN`, e os eventos de cobrança e de assinatura. Os preços ficam em `src/casos-de-uso/planos.ts` e na página do Intervo no site (`site-eficaztech/intervo/`): mude nos dois. Enquanto um preço for nulo, aquele Plano não pode ser assinado.

Fatura vencida: a Organização segue com acesso normal e aviso por 7 dias, depois fica suspensa até o pagamento. Estorno, chargeback ou assinatura removida no Asaas suspendem na hora. A troca de Plano vale a partir da próxima fatura; para um Plano menor, os usuários ativos precisam caber nele. Cancelada a Assinatura, o acesso segue até o fim do período pago, e depois a Organização fica suspensa.

Organização suspensa há 90 dias tem os dados apagados de vez (banco e arquivos dos anexos) pelo mesmo `scripts/teste-gratis.mts`. Os Administradores recebem um aviso por e-mail 7 dias antes, e a exclusão nunca vem antes de 7 dias depois do aviso.

### Demonstração pública

Com `MODO_DEMO=true`, o login mostra um botão por papel (Administrador, Gerente, Desenvolvedor e Usuário de negócio) que entra sem senha como a primeira pessoa ativa daquele papel, e todas as telas avisam que os dados voltam ao início todo dia. Na demonstração não há senha, e ficam desligados: e-mail, convites e gestão de usuários, verificação em duas etapas, Tokens de API, Webhooks de saída e Integração com Git. Anexos ficam limitados a 1 MB.

`docker-compose.demo.yml` sobe a demonstração: a cada subida o contêiner apaga os anexos e recria o banco `intervo_exemplo` com `scripts/semear-exemplo.mts`. Para voltar os dados ao início toda noite, reinicie o contêiner `app` às 4h (no Dokploy, um agendamento no servidor com `docker restart`). O `.env` precisa só de `APP_URL`, `SEGREDO_DA_APLICACAO` e `POSTGRES_PASSWORD`.

```bash
pnpm e2e:demo    # percurso da demonstração, sobre o banco intervo_exemplo
```

## OpenShift

`openshift/intervo.yaml` descreve a instalação no OpenShift: build a partir do `main` no GitHub, PostgreSQL 17, aplicação, rota HTTPS e os agendamentos (Webhooks, Metas, Automações, Resumo diário e backup). Lá os agendamentos são CronJobs e o cron do servidor não é usado. Os Webhooks saem a cada 5 minutos, e não a cada minuto, para não criar um pod por minuto.

Os segredos ficam só no cluster e precisam existir antes do `apply`:

- `intervo-banco`: chave `senha`.
- `intervo`: as variáveis de ambiente da aplicação (`DATABASE_URL`, `ADMIN_*`, `SEGREDO_DA_APLICACAO`, `APP_URL`, `ANEXOS_DIR=/app/dados/anexos`, `CONFIAR_NO_PROXY=true`, `SMTP_URL` com `EMAIL_REMETENTE` e, para o login pelo Keycloak, `KEYCLOAK_*`). Sem SMTP, `EMAIL_OPCIONAL=true` deixa a aplicação subir, mas os e-mails, com os links de senha, vão para o log do pod.

```bash
oc apply -n <projeto> -f openshift/intervo.yaml
oc start-build intervo -n <projeto> --follow    # publica o main atual; a aplicação reinicia sozinha e aplica as migrações
```

Antes de publicar uma versão com migração, faça um backup: `oc create job backup-manual --from=cronjob/intervo-backup -n <projeto>`. Os backups ficam no volume `intervo-backups`, no mesmo cluster; copie-os para fora dele. Depois de mudar o segredo `intervo`, rode `oc rollout restart deploy/intervo -n <projeto>`.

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
