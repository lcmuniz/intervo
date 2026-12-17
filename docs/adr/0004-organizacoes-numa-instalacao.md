# Várias Organizações numa instalação

Para vender por assinatura online, com conta pronta na hora, uma instalação do Intervo passa a atender várias **Organizações**, isoladas no código. A Organização é coluna direta só em `usuarios` e `projetos`; o resto herda pelo Projeto, Chamado, Item ou usuário. O isolamento passa por `exigirAcessoAoProjeto` e pelas poucas consultas que não passam por ele (listagens, Triagem, destinatários de notificação, busca, usuários).

As instalações dedicadas continuam existindo: a migração põe tudo o que já existe numa Organização com Assinatura `dedicada`, e cadastro público e cobrança só ligam por variável de ambiente.

## Considered Options

- **Uma instalação por cliente, criada pela API do Dokploy a cada assinatura.** Quase não mexe no app, mas a conta leva minutos para ficar pronta, cada cliente ocupa memória no servidor (app e PostgreSQL próprios) e atualizar dezenas de instalações vira trabalho de operação. Rejeitada.
- **Um schema do PostgreSQL por Organização.** Isola no banco, mas multiplica migrações e complica a busca global e os jobs, que hoje percorrem a instalação numa consulta. Rejeitada.
- **Row Level Security do PostgreSQL.** Daria uma segunda barreira no banco, mas exige definir a Organização em cada conexão e o Drizzle não ajuda nisso. Pode vir depois, sobre esta decisão.

## Consequences

- Um esquecimento de filtro vaza dados entre clientes. Por isso todo caso de uso que lê ou altera dados ganha um teste com duas Organizações.
- E-mail de quem entra é único na instalação: uma pessoa não tem conta em duas Organizações nesta versão.
- O Keycloak, configurado por variável de ambiente, só vale para instalação com uma Organização.
