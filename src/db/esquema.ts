import { pgEnum, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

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
  senhaHash: text("senha_hash").notNull(),
  papel: papel().notNull(),
  criadoEm: timestamp("criado_em", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const sessoes = pgTable("sessoes", {
  // guarda só o hash do token: um vazamento do banco não entrega sessões válidas
  tokenHash: text("token_hash").primaryKey(),
  usuarioId: uuid("usuario_id")
    .notNull()
    .references(() => usuarios.id),
  expiraEm: timestamp("expira_em", { withTimezone: true }).notNull(),
});
