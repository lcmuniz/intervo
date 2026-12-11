import { sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  boolean,
  date,
  index,
  integer,
  pgEnum,
  pgTable,
  serial,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

const instante = (nome: string) => timestamp(nome, { withTimezone: true });

export const papel = pgEnum("papel", [
  "administrador",
  "desenvolvedor",
  "negocio",
]);

export type Papel = (typeof papel.enumValues)[number];

export const usuarios = pgTable("usuarios", {
  id: uuid().primaryKey().defaultRandom(),
  email: text().notNull().unique(),
  nome: text().notNull(),
  // nulo enquanto o convidado não definiu a senha
  senhaHash: text("senha_hash"),
  papel: papel().notNull(),
  ativo: boolean().notNull().default(true),
  criadoEm: instante("criado_em").notNull().defaultNow(),
});

export const sessoes = pgTable("sessoes", {
  // guarda só o hash do token: um vazamento do banco não entrega sessões válidas
  tokenHash: text("token_hash").primaryKey(),
  usuarioId: uuid("usuario_id")
    .notNull()
    .references(() => usuarios.id),
  expiraEm: instante("expira_em").notNull(),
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
  nome: text().notNull(),
  descricao: text().notNull(),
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
  "aberto",
  "em_analise",
  "recusado",
]);

export const chamados = pgTable(
  "chamados",
  {
    id: uuid().primaryKey().defaultRandom(),
    projetoId: uuid("projeto_id")
      .notNull()
      .references(() => projetos.id),
    solicitanteId: uuid("solicitante_id")
      .notNull()
      .references(() => usuarios.id),
    titulo: text().notNull(),
    descricao: text().notNull(),
    tipo: tipoDeChamado().notNull(),
    urgencia: urgencia().notNull(),
    situacao: situacaoDoChamado().notNull().default("aberto"),
    abertoEm: instante("aberto_em").notNull(),
    // preenchidos só enquanto o Chamado está Recusado
    motivoDaRecusa: text("motivo_da_recusa"),
    duplicadoDeId: uuid("duplicado_de_id").references((): AnyPgColumn => chamados.id),
  },
  (t) => [index("chamados_projeto_aberto_em").on(t.projetoId, t.abertoEm)],
);

export const situacaoDaSprint = pgEnum("situacao_da_sprint", ["planejada", "ativa", "encerrada"]);
export type SituacaoDaSprint = (typeof situacaoDaSprint.enumValues)[number];

/** Período de trabalho de um Projeto. As datas são dias de calendário, sem hora nem fuso. */
export const sprints = pgTable(
  "sprints",
  {
    id: uuid().primaryKey().defaultRandom(),
    projetoId: uuid("projeto_id")
      .notNull()
      .references(() => projetos.id),
    nome: text().notNull(),
    inicio: date({ mode: "string" }).notNull(),
    fim: date({ mode: "string" }).notNull(),
    situacao: situacaoDaSprint().notNull().default("planejada"),
    criadoEm: instante("criado_em").notNull(),
  },
  (t) => [
    index("sprints_projeto").on(t.projetoId),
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

/** Unidade de trabalho do Time. Pertence a no máximo um Chamado e pode não ter nenhum. */
export const itens = pgTable(
  "itens",
  {
    id: uuid().primaryKey().defaultRandom(),
    projetoId: uuid("projeto_id")
      .notNull()
      .references(() => projetos.id),
    chamadoId: uuid("chamado_id").references(() => chamados.id),
    titulo: text().notNull(),
    descricao: text().notNull(),
    tipo: tipoDeItem().notNull(),
    responsavelId: uuid("responsavel_id").references(() => usuarios.id),
    // sem Sprint, o Item está no Backlog
    sprintId: uuid("sprint_id").references(() => sprints.id),
    pontos: integer(),
    status: statusDoItem().notNull().default("a_fazer"),
    /** Posição no Backlog do Projeto: menor vem primeiro. */
    ordem: integer().notNull(),
    // cancelado sai do Backlog, mas não é apagado
    canceladoEm: instante("cancelado_em"),
    criadoEm: instante("criado_em").notNull(),
  },
  (t) => [
    index("itens_projeto_ordem").on(t.projetoId, t.ordem),
    index("itens_chamado").on(t.chamadoId),
    index("itens_sprint").on(t.sprintId),
  ],
);

export const tipoDeEvento = pgEnum("tipo_de_evento", [
  "status",
  "item_vinculado",
  "item_desvinculado",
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
    chamadoId: uuid("chamado_id")
      .notNull()
      .references(() => chamados.id),
    autorId: uuid("autor_id")
      .notNull()
      .references(() => usuarios.id),
    texto: text().notNull(),
    /** Comentário interno: só o Time vê. */
    interno: boolean().notNull().default(false),
    criadoEm: instante("criado_em").notNull(),
  },
  (t) => [index("comentarios_chamado_sequencia").on(t.chamadoId, t.sequencia)],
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
