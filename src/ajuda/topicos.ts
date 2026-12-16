import type { Papel } from "@/db/esquema";

/**
 * Conteúdo da ajuda. Cada tópico é uma tela; cada seção pode valer só para alguns papéis.
 * O mesmo texto serve à ajuda da tela (botão "Ajuda desta tela") e ao guia de cada papel.
 * `**assim**` destaca o nome de um botão, campo ou status.
 *
 * As imagens ficam em public/ajuda e são refeitas com `pnpm ajuda:capturas`.
 */
export type Secao = {
  titulo: string;
  /** Ausente: vale para todos os papéis do tópico. */
  papeis?: Papel[];
  texto?: string;
  passos?: string[];
  imagem?: { arquivo: string; alt: string };
};

type Topico = { titulo: string; resumo: string; papeis: Papel[]; secoes: Secao[] };

const GESTORES: Papel[] = ["administrador", "gerente"];
const TIME: Papel[] = [...GESTORES, "desenvolvedor"];
const COM_CONTA: Papel[] = [...TIME, "negocio"];

// a ordem é a do guia de cada papel
const conteudo = {
  entrar: {
    titulo: "Entrar no Intervo",
    resumo: "O acesso é por convite de um Administrador.",
    papeis: COM_CONTA,
    secoes: [
      {
        titulo: "Com sua conta",
        passos: [
          "Informe seu e-mail ou username e sua senha e clique em **Entrar**. Se a tela mostrar **Entrar com a conta institucional**, clique nele e use o login da instituição.",
          "Se você usa a verificação em duas etapas, informe o código de 6 dígitos do aplicativo autenticador. Sem o celular, use um dos códigos de recuperação.",
          "Depois de várias tentativas erradas, o acesso fica bloqueado por alguns minutos. Espere e tente de novo.",
        ],
      },
      {
        titulo: "Sem conta",
        texto: "Para fazer um pedido sem ter conta, use o link do formulário público nesta mesma tela.",
      },
    ],
  },
  senha: {
    titulo: "Criar ou recuperar a senha",
    resumo: "O link enviado por e-mail serve para criar a primeira senha e para trocar uma esquecida.",
    papeis: COM_CONTA,
    secoes: [
      {
        titulo: "Como fazer",
        passos: [
          "Se você entra com a conta institucional, o Intervo não tem senha própria: troque ou recupere a senha na instituição.",
          "No primeiro acesso, abra o link do convite. Ele vale por 7 dias.",
          "Se esqueceu a senha, peça um link novo em **Esqueci minha senha**. Ele vale por 1 hora.",
          "Cada link funciona uma única vez. Se expirou, peça outro ou fale com um Administrador.",
        ],
      },
    ],
  },
  "duas-etapas": {
    titulo: "Verificação em duas etapas",
    resumo: "Opcional: depois de ativada, o login pede também um código do seu celular.",
    papeis: COM_CONTA,
    secoes: [
      {
        titulo: "Ativar",
        passos: [
          "Instale um aplicativo autenticador no celular.",
          "Leia com ele o QR code da tela, ou digite a chave.",
          "Informe o código de 6 dígitos que o aplicativo mostrar.",
          "Guarde os códigos de recuperação fora do celular. Cada um funciona uma vez, caso você perca o aparelho.",
        ],
      },
      {
        titulo: "Desativar",
        texto: "Em **Minha conta**, informe um código do aplicativo ou de recuperação e clique em **Desativar**.",
      },
    ],
  },
  projetos: {
    titulo: "Projetos",
    resumo: "A página inicial: os Projetos que você acessa, com o andamento de cada um.",
    papeis: COM_CONTA,
    secoes: [
      {
        titulo: "Encontrar seu Projeto",
        texto:
          "Clique em um Projeto para ver os Chamados dele. Se a lista está vazia ou falta um Projeto, peça o vínculo a um Administrador.",
        papeis: ["gerente", "desenvolvedor", "negocio"],
        imagem: { arquivo: "projetos", alt: "Página inicial com a lista de Projetos e o resumo de cada um" },
      },
      {
        titulo: "Criar um Projeto",
        papeis: ["administrador"],
        passos: [
          "Clique em **Novo Projeto** e informe o nome.",
          "Marque **Projeto público** só se pessoas sem conta puderem abrir Chamados nele. O nome do Projeto passa a aparecer no formulário público.",
          "Depois de criar, vincule as pessoas na aba **Pessoas**. Sem vínculo, só Administradores veem o Projeto.",
        ],
        imagem: { arquivo: "novo-projeto", alt: "Janela Novo Projeto, com nome, descrição e a opção Projeto público" },
      },
      {
        titulo: "Projetos arquivados",
        papeis: ["administrador"],
        texto: "Um Projeto arquivado sai das listas, mas nada é apagado. Só Administradores o veem e podem desarquivá-lo.",
      },
    ],
  },
  painel: {
    titulo: "Painel",
    resumo: "O que pede atenção em cada Projeto, numa página só.",
    papeis: GESTORES,
    secoes: [
      {
        titulo: "Ler o Painel",
        passos: [
          "Comece pelos números destacados: Chamados na Triagem, parados e com meta perto do prazo ou estourada.",
          "Clique em um número para abrir a lista correspondente.",
          "Veja também o andamento da Sprint ativa e as últimas avaliações do negócio.",
        ],
        imagem: { arquivo: "painel", alt: "Painel com os números de cada Projeto, a Sprint ativa e as avaliações" },
      },
    ],
  },
  triagem: {
    titulo: "Triagem",
    resumo: "A fila de Chamados Abertos que esperam a sua decisão, do mais antigo ao mais recente.",
    papeis: GESTORES,
    secoes: [
      {
        titulo: "Percorrer a fila",
        passos: [
          "Abra o Chamado que espera há mais tempo.",
          "Aceite, recuse com um motivo ou peça mais informações pelos comentários.",
          "Chamados do formulário público só chegam aqui depois que um Usuário de negócio faz o Repasse.",
        ],
        imagem: { arquivo: "triagem", alt: "Fila da Triagem com os Chamados Abertos" },
      },
    ],
  },
  chamados: {
    titulo: "Chamados do Projeto",
    resumo: "Todos os pedidos feitos ao Projeto, com a situação de cada um.",
    papeis: COM_CONTA,
    secoes: [
      {
        titulo: "Encontrar um Chamado",
        passos: [
          "Clique em um status na faixa do topo para ver só os Chamados naquela situação.",
          "Use **Buscar**, **Tipo** e **Prazo** para refinar e clique em **Filtrar**.",
          "**Exportar CSV** baixa a lista com os filtros que estão na tela.",
        ],
        imagem: { arquivo: "chamados", alt: "Lista de Chamados com a faixa de status e os filtros" },
      },
      {
        titulo: "Fazer um pedido",
        papeis: ["negocio"],
        texto: "Clique em **Abrir Chamado**. Antes, busque se alguém já fez o mesmo pedido.",
      },
      {
        titulo: "Chamados parados",
        papeis: GESTORES,
        texto:
          "Marque **Só parados** para ver os que passaram do limite de dias sem mudar de status. O limite é definido em Configurações.",
      },
      {
        titulo: "Quem abre Chamados",
        papeis: TIME,
        texto: "Só Usuários de negócio abrem Chamados. Para registrar um trabalho do Time, crie um Item no Backlog.",
      },
    ],
  },
  "abrir-chamado": {
    titulo: "Abrir ou editar um Chamado",
    resumo: "Descreva o que precisa, com suas palavras. O Time cuida da parte técnica.",
    papeis: ["negocio"],
    secoes: [
      {
        titulo: "Preencher o pedido",
        passos: [
          "Escreva um título que diga o que acontece, como “Guia de IPVA sai com vencimento no sábado”.",
          "Escolha **Problema** se algo não funciona, ou **Funcionalidade** se é algo novo. Em Problema, a descrição já vem com um roteiro para preencher.",
          "Escolha a urgência. Ela informa o Time sobre a pressa, mas não garante um lugar na fila.",
          "Anexe capturas de tela ou PDF, se ajudarem, e envie. Um PDF anexado abre em nova janela.",
        ],
        imagem: { arquivo: "abrir-chamado", alt: "Formulário de abertura de Chamado preenchido" },
      },
      {
        titulo: "Corrigir depois",
        texto: "Quem abriu o Chamado pode editá-lo enquanto ele estiver **Aberto**. Depois disso, acrescente informações pelos comentários.",
      },
    ],
  },
  chamado: {
    titulo: "Um Chamado",
    resumo: "O pedido, o caminho que ele já percorreu e a conversa sobre ele.",
    papeis: COM_CONTA,
    secoes: [
      {
        titulo: "Acompanhar o andamento",
        texto:
          "O percurso no topo mostra em que ponto o Chamado está. A **Previsão** aparece quando o trabalho entra em uma Sprint, e pode mudar. A Linha do tempo registra cada mudança.",
        imagem: { arquivo: "chamado", alt: "Chamado em desenvolvimento, com o percurso, a previsão e a descrição" },
      },
      {
        titulo: "Conferir a entrega",
        papeis: ["negocio", "administrador"],
        passos: [
          "Quando o Chamado chega a **Em homologação**, confira se o resultado atende ao pedido.",
          "Se atende, clique em **Aceitar entrega**. A nota e o comentário são opcionais.",
          "Se não atende, explique o que faltou e clique em **Reprovar entrega**. O Chamado volta ao Time com o seu texto.",
        ],
        imagem: { arquivo: "homologacao", alt: "Seção Homologação, com as opções de aceitar ou reprovar a entrega" },
      },
      {
        titulo: "Repassar um pedido externo",
        papeis: ["negocio"],
        passos: [
          "Um Chamado **Recebido** veio do formulário público. Confira se o pedido faz sentido.",
          "Para perguntar algo a quem pediu, comente com **Enviar ao Solicitante externo** marcado.",
          "Clique em **Repassar ao Time** para levá-lo à Triagem, ou cancele com um motivo.",
        ],
        imagem: { arquivo: "repasse", alt: "Chamado recebido do formulário público, com a seção Repasse" },
      },
      {
        titulo: "Cancelar",
        papeis: ["negocio"],
        texto:
          "Qualquer Usuário de negócio do Projeto pode cancelar um Chamado que ainda não foi concluído. O motivo fica registrado com o nome de quem cancelou.",
      },
      {
        titulo: "Fazer a Triagem",
        papeis: GESTORES,
        passos: [
          "Clique em **Aceitar Chamado** para levá-lo a Em análise. A partir daí, ele pode receber Itens.",
          "Para recusar, escreva o motivo: o negócio vai ler. Se o pedido é repetido, aponte o original em **Duplicado de**.",
          "Para pedir mais informações, comente e deixe o Chamado Aberto.",
        ],
        imagem: { arquivo: "triagem-do-chamado", alt: "Seção Triagem de um Chamado, com as opções de aceitar e recusar" },
      },
      {
        titulo: "Mesclar e reabrir",
        papeis: GESTORES,
        passos: [
          "Mescle um Chamado repetido no original: os Itens não concluídos e os anexos da abertura passam para ele.",
          "Reabra um Chamado Concluído dizendo qual trabalho falta: um Item que volta ou um Item novo. Um Recusado volta direto a Em análise.",
        ],
      },
      {
        titulo: "Dividir em Itens",
        papeis: TIME,
        texto:
          "Depois de aceito, clique em **Criar Item** para cada parte do trabalho. O status do Chamado acompanha os Itens: com todos concluídos, ele vai para Em homologação.",
      },
      {
        titulo: "Comentar",
        passos: [
          "Escreva em Comentários. O Time e os Usuários de negócio do Projeto leem.",
          "Cite alguém com @username para a pessoa ser notificada.",
          "Você pode corrigir os seus próprios comentários.",
        ],
      },
      {
        titulo: "Comentário interno",
        papeis: TIME,
        texto: "Marque **Comentário interno** para falar só com o Time. Confira antes de enviar: sem a marca, o negócio também lê.",
        imagem: { arquivo: "comentarios", alt: "Conversa de um Chamado, com um comentário interno e o campo para comentar" },
      },
    ],
  },
  progresso: {
    titulo: "Progresso",
    resumo: "Quanto da Sprint já foi concluído e o que ficou pronto nas anteriores.",
    papeis: COM_CONTA,
    secoes: [
      {
        titulo: "O que a página mostra",
        texto:
          "No alto, o percentual da Sprint ativa e os Chamados que ela atende. Abaixo, as Notas das Sprints encerradas, com o que ficou pronto em cada uma.",
        imagem: { arquivo: "progresso", alt: "Progresso da Sprint ativa e as Sprints encerradas" },
      },
    ],
  },
  backlog: {
    titulo: "Backlog",
    resumo: "Os Itens que ainda não estão em nenhuma Sprint.",
    papeis: TIME,
    secoes: [
      {
        titulo: "Criar e planejar Itens",
        passos: [
          "Clique em **Novo Item** para um trabalho sem Chamado. Para atender a um pedido, crie o Item a partir do Chamado.",
          "Para levar um Item a uma Sprint, escolha-a na linha do Item e clique em **Planejar**.",
          "O selo **Bloqueado por** avisa que outro Item precisa terminar antes.",
        ],
        imagem: { arquivo: "backlog", alt: "Backlog com os Itens, a escolha da Sprint e os botões de ordem" },
      },
      {
        titulo: "Definir a ordem",
        papeis: GESTORES,
        texto:
          "Use os botões de cada linha para subir, descer ou levar o Item ao topo. Eles somem quando há um filtro de Épico: limpe o filtro para ordenar.",
      },
      {
        titulo: "Quem define a ordem",
        papeis: ["desenvolvedor"],
        texto: "A ordem é definida pelo Gerente ou pelo Administrador. Comece pelos Itens do topo.",
      },
    ],
  },
  item: {
    titulo: "Um Item",
    resumo: "Uma parte do trabalho do Time, na linguagem técnica.",
    papeis: TIME,
    secoes: [
      {
        titulo: "Preencher o Item",
        passos: [
          "Escolha o tipo: história, defeito ou tarefa técnica.",
          "Defina responsável, pontos e Épico, se já souber. A pessoa responsável é notificada.",
          "Se o trabalho depende de outro Item, informe o código dele em **Bloqueado por**, como I-12.",
        ],
        imagem: { arquivo: "item", alt: "Página de um Item, com seus dados e o bloqueio por outro Item" },
      },
      {
        titulo: "Conversar sobre o Item",
        passos: [
          "Escreva em **Novo comentário**. Só o Time vê; para falar com o negócio, comente no Chamado.",
          "Digite @ para citar alguém do Time. São notificadas as pessoas citadas, a responsável pelo Item e quem já comentou nele.",
          "Use **Editar** para corrigir um comentário seu. O texto anterior fica em Alterações.",
        ],
      },
      {
        titulo: "Cancelar um Item",
        texto: "Um Item cancelado sai do Backlog e da Sprint e não pode mais ser alterado. Um Item Concluído não pode ser cancelado.",
      },
    ],
  },
  epicos: {
    titulo: "Épicos",
    resumo: "Grupos de Itens em torno de um objetivo maior.",
    papeis: TIME,
    secoes: [
      {
        titulo: "Usar Épicos",
        passos: [
          "Crie o Épico com o nome do objetivo.",
          "Associe os Itens a ele pelo campo Épico de cada Item.",
          "Acompanhe o progresso, que soma os pontos concluídos. Sem pontos, ele conta Itens.",
          "Encerre o Épico quando o objetivo for atingido. Encerrado, ele não recebe Itens novos.",
        ],
        imagem: { arquivo: "epicos", alt: "Lista de Épicos com o progresso de cada um" },
      },
    ],
  },
  sprints: {
    titulo: "Sprints",
    resumo: "Os períodos de trabalho do Projeto. Só uma Sprint fica ativa por vez.",
    papeis: TIME,
    secoes: [
      {
        titulo: "Conduzir uma Sprint",
        passos: [
          "Clique em **Nova Sprint**. As datas já vêm sugeridas pela cadência do Projeto.",
          "Planeje os Itens a partir do Backlog.",
          "Clique em **Iniciar Sprint** no primeiro dia. O Quadro passa a mostrar os Itens dela.",
          "No fim, clique em **Encerrar Sprint**. Os Itens não concluídos voltam ao Backlog, e a Sprint não pode ser reaberta.",
        ],
        imagem: { arquivo: "sprints", alt: "Sprints do Projeto, com a ativa, a planejada e seus Itens" },
      },
      {
        titulo: "Desistir de uma Sprint",
        texto: "Só uma Sprint planejada pode ser cancelada. Os Itens dela voltam ao Backlog.",
      },
    ],
  },
  quadro: {
    titulo: "Quadro",
    resumo: "Os Itens da Sprint ativa, em colunas por status.",
    papeis: TIME,
    secoes: [
      {
        titulo: "Atualizar o trabalho",
        passos: [
          "Arraste o cartão para a coluna certa, ou use o botão **Avançar** do cartão.",
          "Para pular ou voltar colunas sem arrastar, abra **Outra coluna** no cartão.",
          "Filtre por responsável para ver só os seus Itens.",
          "Ao concluir o último Item de um Chamado, ele vai sozinho para Em homologação, e o negócio confere.",
          "Em Concluído, o cartão mostra o status do Chamado. Com ele Em homologação, só o Gerente ou o Administrador tira o Item da coluna. Depois do aceite, o Item não sai mais da coluna: para retomá-lo, o Gerente ou o Administrador reabre o Chamado.",
        ],
        imagem: { arquivo: "quadro", alt: "Quadro da Sprint ativa com as colunas de status" },
      },
    ],
  },
  metricas: {
    titulo: "Métricas",
    resumo: "O ritmo do Time e a satisfação do negócio. Só o Time vê esta página.",
    papeis: TIME,
    secoes: [
      {
        titulo: "O que acompanhar",
        passos: [
          "Os pontos que faltam na Sprint ativa, dia a dia.",
          "Os pontos concluídos em cada Sprint encerrada. Compare o Time só com ele mesmo.",
          "O tempo da abertura do Chamado até a entrega e a nota média da homologação.",
        ],
        imagem: { arquivo: "metricas", alt: "Métricas do Projeto, com os gráficos da Sprint e da velocidade" },
      },
    ],
  },
  arquivos: {
    titulo: "Arquivos",
    resumo: "Tudo o que foi anexado aos Chamados do Projeto, do mais novo ao mais antigo.",
    papeis: COM_CONTA,
    secoes: [
      {
        titulo: "Achar um arquivo",
        passos: [
          "Busque pelo nome do arquivo ou escolha o tipo e clique em **Filtrar**.",
          "Clique no nome para abrir o arquivo. Um PDF abre em nova janela.",
          "Clique no Chamado para ver a conversa de onde o arquivo veio.",
        ],
      },
      {
        titulo: "Enviar um arquivo",
        texto: "O envio é feito no Chamado: ao abri-lo ou em um comentário.",
      },
      {
        titulo: "Arquivos internos",
        papeis: TIME,
        texto: "Os anexos de comentários internos aparecem com a marca **Interno: só o Time vê**. O negócio não os encontra aqui.",
      },
    ],
  },
  pessoas: {
    titulo: "Pessoas do Projeto",
    resumo: "Quem acessa este Projeto.",
    papeis: COM_CONTA,
    secoes: [
      {
        titulo: "Dar e tirar acesso",
        papeis: ["administrador"],
        passos: [
          "Escolha a pessoa e clique em **Vincular**. Se ela não aparece na lista, convide-a antes em **Usuários**.",
          "Vincule ao menos um Usuário de negócio: só esse papel abre Chamados e faz o Repasse dos externos.",
          "**Desvincular** tira o acesso ao Projeto, mas mantém a conta da pessoa.",
        ],
        imagem: { arquivo: "pessoas", alt: "Pessoas vinculadas ao Projeto e o campo para vincular" },
      },
      {
        titulo: "Arquivar o Projeto",
        papeis: ["administrador"],
        texto: "O Projeto sai das listas e não aceita alterações. Nada é apagado, e você pode desarquivá-lo depois.",
      },
      {
        titulo: "Mudar quem participa",
        papeis: ["gerente", "desenvolvedor", "negocio"],
        texto: "Só um Administrador vincula e desvincula pessoas.",
      },
    ],
  },
  configuracoes: {
    titulo: "Configurações do Projeto",
    resumo: "As regras de funcionamento do Projeto.",
    papeis: TIME,
    secoes: [
      {
        titulo: "Dados do Projeto",
        papeis: ["administrador"],
        texto:
          "Corrija nome e descrição e defina se o Projeto é público. Ao desmarcar **Projeto público**, ele deixa de receber Chamados de fora, mas os já abertos seguem até o fim.",
        imagem: { arquivo: "configuracoes", alt: "Configurações, com os dados do Projeto e a opção Projeto público" },
      },
      {
        titulo: "Prazos e cadência",
        papeis: GESTORES,
        passos: [
          "Defina a duração e o dia de início das Sprints. As próximas datas são sugeridas a partir daí.",
          "Defina em quantos dias um Chamado sem mudança aparece como parado.",
          "Defina as metas de resposta e de entrega de cada urgência, em horas corridas. Os Gerentes são avisados perto do prazo e quando ele estoura.",
        ],
        imagem: { arquivo: "metas", alt: "Metas de atendimento por urgência, em horas" },
      },
      {
        titulo: "Automações e integrações",
        papeis: GESTORES,
        passos: [
          "Ligue as automações que o Intervo deve aplicar sozinho, de hora em hora.",
          "Ligue a integração com Git para que pull requests movam os Itens citados, como I-42.",
          "Cadastre um webhook de saída para avisar outro sistema sobre Chamados. Trate os segredos como senhas.",
        ],
      },
      {
        titulo: "Só consulta",
        papeis: ["desenvolvedor"],
        texto: "Você vê a cadência, os limites e as metas. Quem altera é o Gerente ou o Administrador.",
      },
    ],
  },
  importar: {
    titulo: "Importar CSV",
    resumo: "Traz Chamados ou Itens em lote, no mesmo formato da exportação.",
    papeis: GESTORES,
    secoes: [
      {
        titulo: "Como importar",
        passos: [
          "Exporte um arquivo do Intervo para usar como modelo.",
          "Preencha as linhas e salve em UTF-8, separado por ponto e vírgula.",
          "Envie e confira a prévia, que aponta os erros linha a linha. Nada é gravado enquanto houver erro.",
          "Status, datas e números do arquivo são ignorados. O Solicitante é achado pelo e-mail entre os Usuários de negócio do Projeto.",
        ],
      },
    ],
  },
  usuarios: {
    titulo: "Usuários",
    resumo: "Quem tem conta no Intervo e com qual papel.",
    papeis: ["administrador"],
    secoes: [
      {
        titulo: "Convidar uma pessoa",
        passos: [
          "Clique em **Convidar pessoa** e informe nome, e-mail e papel.",
          "A pessoa recebe um link para criar a senha, que vale por 7 dias. Se expirar, use **Reenviar convite**. Com a conta institucional não há link: cadastre o mesmo e-mail dela e a pessoa já pode entrar.",
          "Vincule-a aos Projetos, na aba **Pessoas** de cada um.",
        ],
        imagem: { arquivo: "usuarios", alt: "Lista de usuários com papel, situação e ações" },
      },
      {
        titulo: "Escolher o papel",
        passos: [
          "**Usuário de negócio**: abre Chamados, faz o Repasse e confere as entregas.",
          "**Desenvolvedor**: trabalha nos Itens, nas Sprints e no Quadro.",
          "**Gerente**: faz também a Triagem, ordena o Backlog e configura os seus Projetos.",
          "**Administrador**: acessa todos os Projetos e cuida dos usuários, mas não abre Chamados.",
        ],
      },
      {
        titulo: "Quando alguém sai ou perde o celular",
        passos: [
          "**Desativar** corta o acesso na hora e mantém o histórico. **Reativar** devolve o acesso.",
          "**Redefinir duas etapas** serve para quem perdeu o celular e os códigos de recuperação. Confirme antes que o pedido é mesmo da pessoa.",
        ],
      },
    ],
  },
  notificacoes: {
    titulo: "Notificações",
    resumo: "Os avisos sobre o que envolve você.",
    papeis: COM_CONTA,
    secoes: [
      {
        titulo: "Organizar os avisos",
        texto:
          "Clique em um aviso para abrir o Chamado ou o Item. Marque como lido o que já resolveu. O número no menu conta os que faltam ler.",
        imagem: { arquivo: "notificacoes", alt: "Página de Notificações" },
      },
    ],
  },
  busca: {
    titulo: "Busca",
    resumo: "Procura em todos os Projetos que você acessa.",
    papeis: COM_CONTA,
    secoes: [
      {
        titulo: "Como buscar",
        texto: "Digite no campo do menu e tecle Enter. O resultado traz só o que você pode ver.",
      },
    ],
  },
  conta: {
    titulo: "Minha conta",
    resumo: "Seu nome, sua senha e sua segurança.",
    papeis: COM_CONTA,
    secoes: [
      {
        titulo: "O que você pode mudar",
        passos: [
          "Nome de exibição e senha (quem entra com a conta institucional troca a senha na instituição). Para mudar e-mail, username ou papel, fale com um Administrador.",
          "Verificação em duas etapas, que protege a conta mesmo se a senha vazar.",
          "Tokens de API, para outro sistema agir em seu nome. O token aparece uma única vez. Revogue o que não usa mais.",
        ],
        imagem: { arquivo: "conta", alt: "Minha conta, com nome, senha e verificação em duas etapas" },
      },
      {
        titulo: "Resumo diário",
        papeis: TIME,
        texto: "Um e-mail por dia com as notificações que você ainda não leu. Você pode desligá-lo aqui.",
      },
    ],
  },
  "chamado-externo": {
    titulo: "Abrir um Chamado sem conta",
    resumo: "Para quem usa um sistema da instituição e precisa relatar um problema ou pedir algo.",
    papeis: ["externo"],
    secoes: [
      {
        titulo: "Fazer o pedido",
        passos: [
          "Escolha o Projeto, que é o sistema de que você vai falar.",
          "Informe seu nome e um e-mail que você lê: o link de acompanhamento vai para ele.",
          "Conte o que aconteceu e o que esperava. Anexe imagens da tela ou PDF de até 5 MB, se puder, sem mostrar senhas nem dados pessoais.",
          "Clique em **Enviar Chamado** e guarde o link da página que se abre.",
        ],
        imagem: { arquivo: "chamado-externo", alt: "Formulário público de abertura de Chamado" },
      },
    ],
  },
  acompanhar: {
    titulo: "Acompanhar seu Chamado",
    resumo: "Esta página mostra a situação do pedido e as mensagens da equipe.",
    papeis: ["externo"],
    secoes: [
      {
        titulo: "Acompanhar e responder",
        passos: [
          "Veja a situação no alto da página. Você recebe por e-mail as perguntas da equipe e o resultado.",
          "Responda em **Mensagens**, com imagens ou PDF se precisar. Um PDF recebido abre em nova janela.",
          "Não compartilhe o link: quem o tem vê o pedido e responde em seu nome.",
        ],
        imagem: { arquivo: "acompanhar", alt: "Página de acompanhamento, com a situação e as mensagens" },
      },
    ],
  },
} satisfies Record<string, Topico>;

export type IdDoTopico = keyof typeof conteudo;

export const topicos: Record<IdDoTopico, Topico> = conteudo;

export const secoesDoPapel = (id: IdDoTopico, papel: Papel) =>
  topicos[id].secoes.filter((secao) => !secao.papeis || secao.papeis.includes(papel));

/** Os tópicos do guia de um papel, na ordem de leitura. */
export const topicosDoPapel = (papel: Papel) =>
  (Object.keys(topicos) as IdDoTopico[]).filter((id) => topicos[id].papeis.includes(papel));

/** O que cada papel faz, em uma frase, no alto do guia. */
export const resumoDoPapel: Record<Papel, string> = {
  administrador: "Você cuida dos Projetos e das pessoas, e pode fazer a Triagem em qualquer Projeto.",
  gerente: "Você conduz os seus Projetos: decide o que entra, em que ordem, e acompanha os prazos.",
  desenvolvedor: "Você trabalha nos Itens e nas Sprints dos seus Projetos.",
  negocio: "Você faz os pedidos, acompanha o andamento e confere se a entrega atende ao que pediu.",
  externo: "Guia de quem abre um Chamado pelo formulário público, sem conta no Intervo.",
};
