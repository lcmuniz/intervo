import {
  type AnyPgColumn,
  boolean,
  index,
  pgEnum,
  pgTable,
  serial,
  primaryKey,
  text,
  timestamp,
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

/** Linha do tempo do Chamado: cada mudança de status, com quem a causou e quando. */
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
    // texto, e não o enum da parte manual: os status derivados dos Itens também passam por aqui
    statusAnterior: text("status_anterior"),
    statusNovo: text("status_novo").notNull(),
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
