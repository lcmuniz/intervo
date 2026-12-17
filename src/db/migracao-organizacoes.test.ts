import { cpSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Client } from "pg";
import { expect, test } from "vitest";
import { urlAdmin } from "../../testes/url";
import { criarDb } from ".";

const BANCO = "intervo_migracao_v5";
const url = urlAdmin.replace(/\/[^/]+$/, `/${BANCO}`);

/** Cópia da pasta de migrações só até a v5 (antes de `0041_organizacoes`). */
function migracoesDaV5() {
  const pasta = mkdtempSync(path.join(tmpdir(), "intervo-v5-"));
  cpSync("./drizzle", pasta, { recursive: true });
  const caminho = path.join(pasta, "meta/_journal.json");
  const diario = JSON.parse(readFileSync(caminho, "utf8"));
  diario.entries = diario.entries.filter((e: { tag: string }) => e.tag < "0041");
  writeFileSync(caminho, JSON.stringify(diario));
  return pasta;
}

test("a migração põe usuários e Projetos da v5 numa Organização dedicada", async () => {
  const admin = new Client({ connectionString: urlAdmin });
  await admin.connect();
  await admin.query(`DROP DATABASE IF EXISTS ${BANCO} WITH (FORCE)`);
  await admin.query(`CREATE DATABASE ${BANCO}`);
  const db = criarDb(url);
  try {
    await migrate(db, { migrationsFolder: migracoesDaV5() });
    await db.$client.query(`
      INSERT INTO usuarios (email, username, nome, papel) VALUES
        ('ana@exemplo.com', 'ana', 'Ana', 'administrador'),
        ('paula@cliente.com', 'externo-1', 'Paula', 'externo');
      INSERT INTO projetos (nome, descricao) VALUES ('Portal', ''), ('Arquivado', '');
    `);

    await migrate(db, { migrationsFolder: "./drizzle" });

    const { rows: orgs } = await db.$client.query("SELECT id, nome, slug, situacao FROM organizacoes");
    expect(orgs).toEqual([
      { id: expect.any(String), nome: "Minha organização", slug: "minha-organizacao", situacao: "dedicada" },
    ]);
    const { rows } = await db.$client.query(`
      SELECT organizacao_id FROM usuarios UNION ALL SELECT organizacao_id FROM projetos
    `);
    expect(rows).toHaveLength(4);
    expect(rows.every((r) => r.organizacao_id === orgs[0].id)).toBe(true);
  } finally {
    await db.$client.end();
    await admin.query(`DROP DATABASE IF EXISTS ${BANCO} WITH (FORCE)`);
    await admin.end();
  }
});
