import {
  boolean,
  pgEnum,
  pgTable,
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
