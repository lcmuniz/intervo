import { garantirAdministradorInicial } from "../src/casos-de-uso/acesso";
import { criarDb, migrar } from "../src/db";

// Aplica as migrações pendentes e cria o Administrador inicial a partir do ambiente.

function variavelDeAmbiente(nome: string) {
  const valor = process.env[nome];
  if (!valor) throw new Error(`Variável de ambiente ${nome} não definida. Veja .env.example.`);
  return valor;
}

const db = criarDb(variavelDeAmbiente("DATABASE_URL"));
await migrar(db);
await garantirAdministradorInicial(
  { db, agora: () => new Date() },
  {
    email: variavelDeAmbiente("ADMIN_EMAIL"),
    nome: variavelDeAmbiente("ADMIN_NOME"),
    senha: variavelDeAmbiente("ADMIN_SENHA"),
  },
);
await db.$client.end();
console.log("Banco preparado.");
