import { sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  customType,
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

const instante = (nome: string) => timestamp(nome, { withTimezone: true });

export const papel = pgEnum("papel", [
  "administrador",
  "gerente",
  "desenvolvedor",
  "negocio",
  // Solicitante externo: abre Chamados sem conta, pelo formulário público. Nunca tem senha nem sessão
  "externo",
]);

export type Papel = (typeof papel.enumValues)[number];

export const situacaoDaAssinatura = pgEnum("situacao_da_assinatura", [
  // instalação dedicada: nunca cobrada
  "dedicada",
  "teste",
  "ativa",
  "inadimplente",
  "suspensa",
]);

/** Faixa de usuários da Assinatura; os limites e preços ficam em `casos-de-uso/planos.ts`. */
export const plano = pgEnum("plano", ["ate-5", "ate-20", "ate-50"]);

/** Cliente da instalação. Só `usuarios` e `projetos` apontam para ela; o resto herda pelo Projeto, Chamado, Item ou usuário. */
export const organizacoes = pgTable("organizacoes", {
  id: uuid().primaryKey().defaultRandom(),
  nome: text().notNull(),
  // usado nas URLs públicas
  slug: text().notNull().unique(),
  situacao: situacaoDaAssinatura().notNull(),
  // nulo enquanto não assinou (instalação dedicada ou Teste grátis)
  plano: plano(),
  criadaEm: instante("criada_em").notNull().defaultNow(),
  // fim do Teste grátis; nulo em quem nunca esteve em teste
  testeAte: instante("teste_ate"),
  // último aviso por e-mail do fim do teste: "3-dias" ou "fim"; impede repetir
  avisoDoTeste: text("aviso_do_teste"),
  // aceite dos Termos de uso no cadastro público
  termosAceitosEm: instante("termos_aceitos_em"),
  versaoDosTermos: text("versao_dos_termos"),
  // e-mail de quem criou a conta confirmado: só então convida outras pessoas
  emailConfirmadoEm: instante("email_confirmado_em"),
  // cliente e assinatura no Asaas; a assinatura é a atual, eventos de outra são ignorados
  asaasClienteId: text("asaas_cliente_id"),
  asaasAssinaturaId: text("asaas_assinatura_id"),
  // fatura vencida e não paga desde: depois de 7 dias a Organização fica suspensa
  vencidaDesde: instante("vencida_desde"),
  // Assinatura cancelada: o acesso segue até o fim do período pago, depois a Organização fica suspensa
  acessoAte: instante("acesso_ate"),
  // desde quando está suspensa: depois do prazo de guarda os dados são apagados
  suspensaEm: instante("suspensa_em"),
  // aviso por e-mail da exclusão já enviado; a exclusão só vem 7 dias depois dele
  avisoDeExclusaoEm: instante("aviso_de_exclusao_em"),
});

/** Eventos do webhook do Asaas já tratados: o id do Asaas impede tratar o mesmo evento duas vezes. */
export const eventosDoAsaas = pgTable("eventos_do_asaas", {
  id: text().primaryKey(),
  tipo: text().notNull(),
  recebidoEm: instante("recebido_em").notNull().defaultNow(),
});

/** Faturas (pagamentos) da Assinatura no Asaas, para a tela da Assinatura. */
export const faturas = pgTable("faturas", {
  asaasId: text("asaas_id").primaryKey(),
  organizacaoId: uuid("organizacao_id")
    .notNull()
    .references(() => organizacoes.id, { onDelete: "cascade" }),
  valorEmCentavos: integer("valor_em_centavos").notNull(),
  // "AAAA-MM-DD", como o Asaas manda
  vencimento: text().notNull(),
  // pendente, paga, vencida, estornada ou cancelada
  situacao: text().notNull(),
  url: text(),
});

export const usuarios = pgTable(
  "usuarios",
  {
    id: uuid().primaryKey().defaultRandom(),
    organizacaoId: uuid("organizacao_id")
      .notNull()
      .references(() => organizacoes.id),
    email: text().notNull(),
    username: text().notNull(),
    nome: text().notNull(),
    // nulo enquanto o convidado não definiu a senha
    senhaHash: text("senha_hash"),
    papel: papel().notNull(),
    ativo: boolean().notNull().default(true),
    criadoEm: instante("criado_em").notNull().defaultNow(),
    // Resumo diário por e-mail das notificações não lidas; só o Time recebe
    resumoDiario: boolean("resumo_diario").notNull().default(true),
    // criação da notificação mais recente já incluída num resumo: a próxima rodada começa depois dela
    ultimoResumoAte: instante("ultimo_resumo_ate"),
    /**
     * Verificação em duas etapas (TOTP): o segredo vai cifrado com a chave da aplicação.
     * Com segredo e sem `duasEtapasAtivadaEm`, a ativação começou e espera o primeiro código.
     */
    segredoDuasEtapas: text("segredo_duas_etapas"),
    duasEtapasAtivadaEm: instante("duas_etapas_ativada_em"),
    // último passo de 30 s aceito: o mesmo código não vale duas vezes
    ultimoPassoDuasEtapas: integer("ultimo_passo_duas_etapas"),
  },
  // quem entra tem e-mail e username únicos na instalação; Solicitantes externos (e usuários de sistema), só na Organização
  (t) => [
    uniqueIndex("usuarios_email_de_conta").on(t.email).where(sql`${t.papel} <> 'externo'`),
    uniqueIndex("usuarios_username_de_conta").on(t.username).where(sql`${t.papel} <> 'externo'`),
    uniqueIndex("usuarios_email_externo").on(t.organizacaoId, t.email).where(sql`${t.papel} = 'externo'`),
    uniqueIndex("usuarios_username_externo").on(t.organizacaoId, t.username).where(sql`${t.papel} = 'externo'`),
  ],
);

export const sessoes = pgTable("sessoes", {
  // guarda só o hash do token: um vazamento do banco não entrega sessões válidas
  tokenHash: text("token_hash").primaryKey(),
  usuarioId: uuid("usuario_id")
    .notNull()
    .references(() => usuarios.id),
  expiraEm: instante("expira_em").notNull(),
  // senha certa de quem tem duas etapas: a sessão só vale depois do código, e expira em minutos
  aguardaCodigo: boolean("aguarda_codigo").notNull().default(false),
});

/** Códigos de recuperação da verificação em duas etapas, de uso único. Só o hash fica no banco. */
export const codigosDeRecuperacao = pgTable("codigos_de_recuperacao", {
  hash: text().primaryKey(),
  usuarioId: uuid("usuario_id")
    .notNull()
    .references(() => usuarios.id),
  usadoEm: instante("usado_em"),
});

/** Tokens de uso único enviados por e-mail: convite e redefinição de senha. */
export const tokensDeSenha = pgTable("tokens_de_senha", {
  tokenHash: text("token_hash").primaryKey(),
  usuarioId: uuid("usuario_id")
    .notNull()
    .references(() => usuarios.id),
  expiraEm: instante("expira_em").notNull(),
});

export const projetos = pgTable("projetos", {
  id: uuid().primaryKey().defaultRandom(),
  organizacaoId: uuid("organizacao_id")
    .notNull()
    .references(() => organizacoes.id),
  nome: text().notNull(),
  descricao: text().notNull(),
  /** Cadência padrão das Sprints deste Projeto, usada para sugerir datas ao criar a próxima. */
  duracaoDaSprintEmSemanas: integer("duracao_da_sprint_em_semanas").notNull().default(2),
  /** Dia da semana (0 = domingo … 6 = sábado) em que uma nova Sprint começa por padrão. */
  diaDeInicioDaSprint: integer("dia_de_inicio_da_sprint").notNull().default(1),
  /** Dias em Recebido ou Aberto até o Chamado ser destacado como parado. */
  diasAteParadoNaEntrada: integer("dias_ate_parado_na_entrada").notNull().default(3),
  /** Dias em Em homologação até o Chamado ser destacado como parado. */
  diasAteParadoNaHomologacao: integer("dias_ate_parado_na_homologacao").notNull().default(5),
  /**
   * Metas de atendimento, em horas corridas desde a abertura: até a primeira resposta do Time
   * e até a entrega (chegada a Em homologação), por Urgência.
   */
  horasDeRespostaAlta: integer("horas_de_resposta_alta").notNull().default(4),
  horasDeEntregaAlta: integer("horas_de_entrega_alta").notNull().default(72),
  horasDeRespostaMedia: integer("horas_de_resposta_media").notNull().default(24),
  horasDeEntregaMedia: integer("horas_de_entrega_media").notNull().default(240),
  horasDeRespostaBaixa: integer("horas_de_resposta_baixa").notNull().default(72),
  horasDeEntregaBaixa: integer("horas_de_entrega_baixa").notNull().default(720),
  /**
   * Segredo do webhook de Git. Fica em claro porque a assinatura do GitHub é um HMAC do corpo com
   * o próprio segredo: um hash não bastaria para conferi-la. Nulo enquanto a integração não foi ligada.
   */
  segredoDoWebhook: text("segredo_do_webhook"),
  /** Aceita Chamados de Solicitantes externos pelo formulário público. */
  publico: boolean().notNull().default(false),
  arquivadoEm: instante("arquivado_em"),
  criadoEm: instante("criado_em").notNull().defaultNow(),
});

/** Vínculo de um Desenvolvedor ou Usuário de negócio a um Projeto. */
export const vinculos = pgTable(
  "vinculos",
  {
    usuarioId: uuid("usuario_id")
      .notNull()
      .references(() => usuarios.id),
    projetoId: uuid("projeto_id")
      .notNull()
      .references(() => projetos.id),
  },
  (t) => [primaryKey({ columns: [t.usuarioId, t.projetoId] })],
);

export const tipoDeChamado = pgEnum("tipo_de_chamado", ["problema", "funcionalidade"]);
export type TipoDeChamado = (typeof tipoDeChamado.enumValues)[number];

export const urgencia = pgEnum("urgencia", ["baixa", "media", "alta"]);
export type Urgencia = (typeof urgencia.enumValues)[number];

/**
 * Parte manual do Status do chamado, resultado da Triagem. Planejado, Em
 * desenvolvimento e Concluído não são gravados: derivam dos Itens (ADR 0001).
 */
export const situacaoDoChamado = pgEnum("situacao_do_chamado", [
  // aberto por Solicitante externo: espera o Repasse da área de negócio antes de ir à Triagem
  "recebido",
  "aberto",
  "em_analise",
  "recusado",
  "cancelado",
]);

const tsvector = customType<{ data: string }>({ dataType: () => "tsvector" });

/**
 * Texto da busca global: título com peso A e descrição com peso B, na configuração
 * `portugues_sem_acento` (o `portuguese` com `unaccent`, criada na migração da busca).
 * O que se busca passa pela mesma configuração, por `consultaDeTexto`.
 */
const textoDeBusca = () =>
  tsvector("busca")
    .notNull()
    .generatedAlwaysAs(
      sql`setweight(to_tsvector('portugues_sem_acento'::regconfig, titulo), 'A') || setweight(to_tsvector('portugues_sem_acento'::regconfig, descricao), 'B')`,
    );

export const chamados = pgTable(
  "chamados",
  {
    id: uuid().primaryKey().defaultRandom(),
    projetoId: uuid("projeto_id")
      .notNull()
      .references(() => projetos.id),
    /** Numeração sequencial automática por Projeto, começando em 1 (#1, #2, …). */
    numero: integer().notNull(),
    solicitanteId: uuid("solicitante_id")
      .notNull()
      .references(() => usuarios.id),
    titulo: text().notNull(),
    descricao: text().notNull(),
    tipo: tipoDeChamado().notNull(),
    urgencia: urgencia().notNull(),
    situacao: situacaoDoChamado().notNull().default("aberto"),
    abertoEm: instante("aberto_em").notNull(),
    // quando e por quem a entrega foi aceita na Homologação; vazios enquanto houver trabalho por homologar
    homologadoEm: instante("homologado_em"),
    homologadoPorId: uuid("homologado_por_id").references(() => usuarios.id),
    /** Avaliação opcional dada no aceite: nota de 1 a 5 e comentário. Caduca com o aceite. */
    notaDaAvaliacao: integer("nota_da_avaliacao"),
    comentarioDaAvaliacao: text("comentario_da_avaliacao"),
    // preenchidos só enquanto o Chamado está Recusado
    motivoDaRecusa: text("motivo_da_recusa"),
    duplicadoDeId: uuid("duplicado_de_id").references((): AnyPgColumn => chamados.id),
    /** Quando o duplicado foi mesclado no original: Itens e anexos foram para lá, e o Solicitante passou a acompanhá-lo. */
    mescladoEm: instante("mesclado_em"),
    // preenchidos só enquanto o Chamado está Cancelado pela área de negócio
    canceladoEm: instante("cancelado_em"),
    canceladoPorId: uuid("cancelado_por_id").references(() => usuarios.id),
    motivoDoCancelamento: text("motivo_do_cancelamento"),
    /**
     * Só nos Chamados de Solicitante externo: o código do link de acompanhamento.
     * Guardado em claro, e não como hash, porque cada e-mail ao Solicitante reenvia o link.
     */
    codigoDeAcompanhamento: text("codigo_de_acompanhamento").unique(),
    busca: textoDeBusca(),
  },
  (t) => [
    index("chamados_busca").using("gin", t.busca),
    index("chamados_projeto_aberto_em").on(t.projetoId, t.abertoEm),
    uniqueIndex("chamados_projeto_numero").on(t.projetoId, t.numero),
  ],
);

// cancelada: Sprint planejada que não vai acontecer; os Itens voltam ao Backlog e ela não é apagada
export const situacaoDaSprint = pgEnum("situacao_da_sprint", [
  "planejada",
  "ativa",
  "encerrada",
  "cancelada",
]);
export type SituacaoDaSprint = (typeof situacaoDaSprint.enumValues)[number];

export type ChamadoEntregue = { id: string; numero: number; titulo: string };

/** Período de trabalho de um Projeto. As datas são dias de calendário, sem hora nem fuso. */
export const sprints = pgTable(
  "sprints",
  {
    id: uuid().primaryKey().defaultRandom(),
    projetoId: uuid("projeto_id")
      .notNull()
      .references(() => projetos.id),
    /** Numeração sequencial automática por Projeto, começando em 1 (Sprint #1, Sprint #2, …). */
    numero: integer().notNull(),
    nome: text().notNull(),
    inicio: date({ mode: "string" }).notNull(),
    fim: date({ mode: "string" }).notNull(),
    situacao: situacaoDaSprint().notNull().default("planejada"),
    criadoEm: instante("criado_em").notNull(),
    iniciadaEm: instante("iniciada_em"),
    /**
     * Notas da Sprint: os Chamados que chegaram a Em homologação ou Concluído durante ela,
     * gravados no encerramento. Nulo nas Sprints não encerradas e nas encerradas antes desta coluna.
     */
    entregues: jsonb().$type<ChamadoEntregue[]>(),
  },
  (t) => [
    index("sprints_projeto").on(t.projetoId),
    uniqueIndex("sprints_projeto_numero").on(t.projetoId, t.numero),
    // no máximo uma Sprint ativa por Projeto, garantido pelo banco
    uniqueIndex("sprints_uma_ativa_por_projeto")
      .on(t.projetoId)
      .where(sql`${t.situacao} = 'ativa'`),
  ],
);

export const tipoDeItem = pgEnum("tipo_de_item", ["historia", "defeito", "tarefa_tecnica"]);
export type TipoDeItem = (typeof tipoDeItem.enumValues)[number];

export const statusDoItem = pgEnum("status_do_item", [
  "a_fazer",
  "em_andamento",
  "em_revisao",
  "concluido",
]);
export type StatusDoItem = (typeof statusDoItem.enumValues)[number];

/** Agrupa Itens de um Projeto em torno de um objetivo maior. Mostrado como E-3. */
export const epicos = pgTable(
  "epicos",
  {
    id: uuid().primaryKey().defaultRandom(),
    projetoId: uuid("projeto_id")
      .notNull()
      .references(() => projetos.id),
    /** Sequencial por Projeto, independente da numeração dos Itens. */
    numero: integer().notNull(),
    titulo: text().notNull(),
    descricao: text().notNull(),
    // encerrado não recebe Itens novos, mas continua mostrando os que tem
    encerradoEm: instante("encerrado_em"),
    criadoEm: instante("criado_em").notNull(),
  },
  (t) => [uniqueIndex("epicos_projeto_numero").on(t.projetoId, t.numero)],
);

/** Unidade de trabalho do Time. Pertence a no máximo um Chamado e pode não ter nenhum. */
export const itens = pgTable(
  "itens",
  {
    id: uuid().primaryKey().defaultRandom(),
    projetoId: uuid("projeto_id")
      .notNull()
      .references(() => projetos.id),
    /** Sequencial por Projeto, mostrado como I-42 e citado assim nas pull requests. */
    numero: integer().notNull(),
    chamadoId: uuid("chamado_id").references(() => chamados.id),
    epicoId: uuid("epico_id").references(() => epicos.id),
    titulo: text().notNull(),
    descricao: text().notNull(),
    tipo: tipoDeItem().notNull(),
    responsavelId: uuid("responsavel_id").references(() => usuarios.id),
    // sem Sprint, o Item está no Backlog
    sprintId: uuid("sprint_id").references(() => sprints.id),
    pontos: integer(),
    /** Quando o Item entrou em Concluído; limpo ao sair. Itens concluídos antes desta coluna ficam sem data. */
    concluidoEm: instante("concluido_em"),
    status: statusDoItem().notNull().default("a_fazer"),
    /** Posição no Backlog do Projeto: menor vem primeiro. */
    ordem: integer().notNull(),
    // cancelado sai do Backlog, mas não é apagado
    canceladoEm: instante("cancelado_em"),
    criadoEm: instante("criado_em").notNull(),
    busca: textoDeBusca(),
  },
  (t) => [
    index("itens_busca").using("gin", t.busca),
    index("itens_projeto_ordem").on(t.projetoId, t.ordem),
    uniqueIndex("itens_projeto_numero").on(t.projetoId, t.numero),
    index("itens_chamado").on(t.chamadoId),
    index("itens_sprint").on(t.sprintId),
    index("itens_epico").on(t.epicoId),
  ],
);

/** Um Item que espera outro do mesmo Projeto terminar. O caso de uso impede ciclos. */
export const bloqueios = pgTable(
  "bloqueios",
  {
    itemId: uuid("item_id")
      .notNull()
      .references(() => itens.id),
    bloqueadoPorId: uuid("bloqueado_por_id")
      .notNull()
      .references(() => itens.id),
    criadoEm: instante("criado_em").notNull(),
  },
  (t) => [primaryKey({ columns: [t.itemId, t.bloqueadoPorId] }), index("bloqueios_bloqueado_por").on(t.bloqueadoPorId)],
);

/** Entregas de webhook de Git já processadas: o provedor reenvia, e a mesma entrega não vale duas vezes. */
export const entregasDeWebhook = pgTable(
  "entregas_de_webhook",
  {
    projetoId: uuid("projeto_id")
      .notNull()
      .references(() => projetos.id),
    // X-GitHub-Delivery ou X-Gitlab-Event-UUID
    entrega: text().notNull(),
    recebidaEm: instante("recebida_em").notNull(),
  },
  (t) => [primaryKey({ columns: [t.projetoId, t.entrega] })],
);

export const tipoDeEvento = pgEnum("tipo_de_evento", [
  "status",
  "item_vinculado",
  "item_desvinculado",
  // no original: um duplicado foi mesclado nele; o detalhe cita o duplicado
  "mesclado",
  // a Automação Lembrar homologação avisou o negócio; marca também que esta passagem já foi lembrada
  "lembrete_de_homologacao",
]);

/** Linha do tempo do Chamado: mudanças de status e vínculos com Itens, com quem as causou e quando. */
export const eventosDoChamado = pgTable(
  "eventos_do_chamado",
  {
    id: uuid().primaryKey().defaultRandom(),
    // ordem de gravação: desempata eventos gravados no mesmo instante
    sequencia: serial().notNull(),
    chamadoId: uuid("chamado_id")
      .notNull()
      .references(() => chamados.id),
    autorId: uuid("autor_id")
      .notNull()
      .references(() => usuarios.id),
    em: instante("em").notNull(),
    tipo: tipoDeEvento().notNull().default("status"),
    // preenchidos nos eventos de status. Texto, e não o enum da parte manual: os status derivados dos Itens também passam por aqui
    statusAnterior: text("status_anterior"),
    statusNovo: text("status_novo"),
    // preenchido nos eventos de vínculo
    itemId: uuid("item_id").references(() => itens.id),
    /** Texto que acompanha a mudança, como o motivo de uma Recusa. */
    detalhe: text(),
  },
  (t) => [index("eventos_do_chamado_chamado_sequencia").on(t.chamadoId, t.sequencia)],
);

export const comentarios = pgTable(
  "comentarios",
  {
    id: uuid().primaryKey().defaultRandom(),
    // ordem de gravação: desempata comentários do mesmo instante
    sequencia: serial().notNull(),
    // o comentário é de um Chamado ou de um Item, nunca dos dois
    chamadoId: uuid("chamado_id").references(() => chamados.id),
    itemId: uuid("item_id").references(() => itens.id),
    autorId: uuid("autor_id")
      .notNull()
      .references(() => usuarios.id),
    texto: text().notNull(),
    /** Comentário interno: só o Time vê. O de Item é sempre interno. */
    interno: boolean().notNull().default(false),
    /** Dirigido ao Solicitante externo: ele vê no link de acompanhamento e recebe por e-mail. */
    paraOSolicitante: boolean("para_o_solicitante").notNull().default(false),
    criadoEm: instante("criado_em").notNull(),
    /** Última correção do texto pelo autor. O texto anterior não é guardado. */
    editadoEm: instante("editado_em"),
  },
  (t) => [
    index("comentarios_chamado_sequencia").on(t.chamadoId, t.sequencia),
    index("comentarios_item_sequencia").on(t.itemId, t.sequencia),
    check("comentarios_um_alvo", sql`(${t.chamadoId} IS NULL) <> (${t.itemId} IS NULL)`),
    check("comentarios_do_item_internos", sql`${t.itemId} IS NULL OR ${t.interno}`),
  ],
);

/** Arquivo anexado a um Chamado, na abertura ou em um comentário. Nunca é apagado. */
export const anexos = pgTable(
  "anexos",
  {
    id: uuid().primaryKey().defaultRandom(),
    // ordem de envio
    sequencia: serial().notNull(),
    chamadoId: uuid("chamado_id")
      .notNull()
      .references(() => chamados.id),
    // nulo: anexado na abertura do Chamado. Preenchido: herda a visibilidade do comentário
    comentarioId: uuid("comentario_id").references(() => comentarios.id),
    autorId: uuid("autor_id")
      .notNull()
      .references(() => usuarios.id),
    nomeOriginal: text("nome_original").notNull(),
    tipo: text().notNull(),
    tamanho: integer().notNull(),
    // nome do arquivo no armazenamento: gerado aqui, sem nada do que o usuário enviou
    chave: text().notNull().unique(),
    criadoEm: instante("criado_em").notNull(),
  },
  (t) => [index("anexos_chamado").on(t.chamadoId), index("anexos_comentario").on(t.comentarioId)],
);

/** Anexos do Chamado que o Time escolheu levar para um Item. O arquivo não é copiado: o Item aponta para ele. */
export const anexosDoItem = pgTable(
  "anexos_do_item",
  {
    itemId: uuid("item_id")
      .notNull()
      .references(() => itens.id),
    anexoId: uuid("anexo_id")
      .notNull()
      .references(() => anexos.id),
  },
  (t) => [primaryKey({ columns: [t.itemId, t.anexoId] })],
);

export const tipoDeNotificacao = pgEnum("tipo_de_notificacao", [
  "chamado_aberto",
  "status_alterado",
  "comentario_publico",
  "comentario_interno",
  "item_atribuido",
  "mencao",
  // Metas de atendimento: 80% do prazo passado, e prazo estourado
  "meta_perto",
  "meta_estourada",
]);
export type TipoDeNotificacao = (typeof tipoDeNotificacao.enumValues)[number];

/** Central de notificações dentro do sistema: lidas e não lidas por usuário. */
export const notificacoes = pgTable(
  "notificacoes",
  {
    id: uuid().primaryKey().defaultRandom(),
    // ordem de gravação: desempata notificações gravadas no mesmo instante
    sequencia: serial().notNull(),
    usuarioId: uuid("usuario_id")
      .notNull()
      .references(() => usuarios.id),
    projetoId: uuid("projeto_id")
      .notNull()
      .references(() => projetos.id),
    chamadoId: uuid("chamado_id").references(() => chamados.id),
    itemId: uuid("item_id").references(() => itens.id),
    autorId: uuid("autor_id")
      .notNull()
      .references(() => usuarios.id),
    tipo: tipoDeNotificacao().notNull(),
    titulo: text().notNull(),
    detalhe: text(),
    link: text().notNull(),
    lidaEm: instante("lida_em"),
    criadoEm: instante("criado_em").notNull(),
  },
  (t) => [
    index("notificacoes_usuario_criado_em").on(t.usuarioId, t.criadoEm),
    index("notificacoes_usuario_nao_lidas")
      .on(t.usuarioId)
      .where(sql`${t.lidaEm} IS NULL`),
  ],
);

/**
 * Tokens pessoais da API (`/api/v1`). Só o hash fica no banco; o token aparece uma vez, na criação.
 * O token age com os acessos de quem o criou. Revogar apaga a linha.
 */
export const tokensDeApi = pgTable(
  "tokens_de_api",
  {
    id: uuid().primaryKey().defaultRandom(),
    usuarioId: uuid("usuario_id")
      .notNull()
      .references(() => usuarios.id),
    nome: text().notNull(),
    tokenHash: text("token_hash").notNull().unique(),
    /** Sem escrita, o token só lê: abrir Chamado e comentar são recusados. */
    escrita: boolean().notNull(),
    criadoEm: instante("criado_em").notNull(),
    ultimoUsoEm: instante("ultimo_uso_em"),
  },
  (t) => [index("tokens_de_api_usuario").on(t.usuarioId)],
);

/**
 * Tentativas contadas para limitar abusos (login, redefinição de senha), por chave
 * como "login:usuario:<id>" ou "login:origem:<ip>". Ficam no banco para sobreviver a reinícios.
 */
export const tentativas = pgTable(
  "tentativas",
  {
    id: serial().primaryKey(),
    chave: text().notNull(),
    em: instante("em").notNull(),
  },
  (t) => [index("tentativas_chave_em").on(t.chave, t.em), index("tentativas_em").on(t.em)],
);

/**
 * Registro de alterações: quem mudou qual campo de um Chamado, Item ou comentário, quando,
 * e os valores antes e depois. Visível só ao Time. Status fica na Linha do tempo, não aqui.
 * Exatamente um entre Chamado e Item é preenchido; a edição de comentário vai no Chamado dele.
 */
export const alteracoes = pgTable(
  "alteracoes",
  {
    id: uuid().primaryKey().defaultRandom(),
    // ordem de gravação: desempata alterações gravadas no mesmo instante
    sequencia: serial().notNull(),
    chamadoId: uuid("chamado_id").references(() => chamados.id),
    itemId: uuid("item_id").references(() => itens.id),
    comentarioId: uuid("comentario_id").references(() => comentarios.id),
    campo: text().notNull(),
    // texto legível na hora da mudança (nome do responsável, da Sprint), ou o código dos campos de lista fixa
    valorAnterior: text("valor_anterior"),
    valorNovo: text("valor_novo"),
    autorId: uuid("autor_id")
      .notNull()
      .references(() => usuarios.id),
    em: instante("em").notNull(),
  },
  (t) => [
    index("alteracoes_chamado_sequencia").on(t.chamadoId, t.sequencia),
    index("alteracoes_item_sequencia").on(t.itemId, t.sequencia),
    check("alteracoes_um_alvo", sql`(${t.chamadoId} IS NULL) <> (${t.itemId} IS NULL)`),
  ],
);

/**
 * Avisos de Meta de atendimento já dados: um por Chamado, meta, nível e início da contagem.
 * A reprovação na Homologação reinicia a contagem de entrega, e o novo início pode avisar de novo.
 */
export const avisosDeMeta = pgTable(
  "avisos_de_meta",
  {
    chamadoId: uuid("chamado_id")
      .notNull()
      .references(() => chamados.id),
    // "resposta" ou "entrega"
    meta: text().notNull(),
    // "perto" ou "estourada"
    nivel: text().notNull(),
    inicio: instante("inicio").notNull(),
  },
  (t) => [primaryKey({ columns: [t.chamadoId, t.meta, t.nivel, t.inicio] })],
);

export const situacaoDaEntrega = pgEnum("situacao_da_entrega", ["pendente", "entregue", "falhou"]);

/**
 * Webhook de saída: uma URL que recebe, assinados com o segredo, os eventos assinados do Projeto.
 * O segredo fica em claro pelo mesmo motivo do webhook de Git: a assinatura é um HMAC com ele.
 */
export const webhooksDeSaida = pgTable(
  "webhooks_de_saida",
  {
    id: uuid().primaryKey().defaultRandom(),
    projetoId: uuid("projeto_id")
      .notNull()
      .references(() => projetos.id),
    url: text().notNull(),
    // "chamado_aberto" e/ou "status_do_chamado"
    eventos: text().array().notNull(),
    segredo: text().notNull(),
    criadoPorId: uuid("criado_por_id")
      .notNull()
      .references(() => usuarios.id),
    criadoEm: instante("criado_em").notNull(),
  },
  (t) => [index("webhooks_de_saida_projeto").on(t.projetoId)],
);

/**
 * Entrega: um evento a caminho de um Webhook de saída. O corpo é gravado na hora do evento
 * para que toda nova tentativa mande o mesmo conteúdo. Avisos recebidos do Git ficam em `entregas_de_webhook`.
 */
export const entregasDeWebhookDeSaida = pgTable(
  "entregas_de_webhook_de_saida",
  {
    id: uuid().primaryKey().defaultRandom(),
    webhookId: uuid("webhook_id")
      .notNull()
      .references(() => webhooksDeSaida.id, { onDelete: "cascade" }),
    chamadoId: uuid("chamado_id")
      .notNull()
      .references(() => chamados.id),
    evento: text().notNull(),
    corpo: text().notNull(),
    situacao: situacaoDaEntrega().notNull().default("pendente"),
    tentativas: integer().notNull().default(0),
    proximaTentativaEm: instante("proxima_tentativa_em").notNull(),
    ultimoCodigo: integer("ultimo_codigo"),
    ultimoErro: text("ultimo_erro"),
    criadaEm: instante("criada_em").notNull(),
  },
  (t) => [
    index("entregas_de_saida_fila").on(t.situacao, t.proximaTentativaEm),
    index("entregas_de_saida_webhook").on(t.webhookId, t.criadaEm),
  ],
);

/**
 * Automação ligada ou ajustada num Projeto. As regras vêm de um catálogo fixo no código;
 * sem linha, a regra está desligada e vale o padrão dos parâmetros.
 */
export const automacoes = pgTable(
  "automacoes",
  {
    projetoId: uuid("projeto_id")
      .notNull()
      .references(() => projetos.id),
    regra: text().notNull(),
    ligada: boolean().notNull(),
    /** Valores dos parâmetros da regra, validados pelo catálogo. */
    parametros: jsonb().$type<Record<string, number>>().notNull(),
    alteradaPorId: uuid("alterada_por_id")
      .notNull()
      .references(() => usuarios.id),
    alteradaEm: instante("alterada_em").notNull(),
  },
  (t) => [primaryKey({ columns: [t.projetoId, t.regra] })],
);
