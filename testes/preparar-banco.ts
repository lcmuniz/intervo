import { Client } from "pg";
import { criarDb, migrar } from "../src/db";
import { urlAdmin, urlTeste } from "./url";

/** Recria o banco de teste do zero e aplica as migrações, uma vez por execução. */
export default async function prepararBanco() {
  const admin = new Client({ connectionString: urlAdmin });
  await admin.connect();
  await admin.query("DROP DATABASE IF EXISTS intervo_teste WITH (FORCE)");
  await admin.query("CREATE DATABASE intervo_teste");
  await admin.end();

  const db = criarDb(urlTeste);
  await migrar(db);
  await db.$client.end();
}
