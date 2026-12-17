import { garantirAdministradorInicial } from "../src/casos-de-uso/acesso";
import { exigirOrganizacaoUnicaParaOKeycloak, nomearOrganizacaoInicial } from "../src/casos-de-uso/organizacoes";
import { criarDb, migrar } from "../src/db";

// Aplica as migrações pendentes e cria o Administrador inicial a partir do ambiente.

function variavelDeAmbiente(nome: string) {
  const valor = process.env[nome];
  if (!valor) throw new Error(`Variável de ambiente ${nome} não definida. Veja .env.example.`);
  return valor;
}

const db = criarDb(variavelDeAmbiente("DATABASE_URL"));
await migrar(db);
if (process.env.ORGANIZACAO_NOME) await nomearOrganizacaoInicial({ db }, process.env.ORGANIZACAO_NOME);
// recusa a subida: o app não chega a abrir com o login de uma Organização valendo para todas
if (process.env.KEYCLOAK_URL) await exigirOrganizacaoUnicaParaOKeycloak({ db });
await garantirAdministradorInicial(
  { db },
  {
    email: variavelDeAmbiente("ADMIN_EMAIL"),
    nome: variavelDeAmbiente("ADMIN_NOME"),
    senha: variavelDeAmbiente("ADMIN_SENHA"),
  },
);
await db.$client.end();
console.log("Banco preparado.");
