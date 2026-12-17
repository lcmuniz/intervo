// Recria o banco dos testes de ponta a ponta e deixa nele só o que não é assunto
// dos testes: as três pessoas e os dois Projetos, criados pelos casos de uso.
import { Client } from "pg";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { ARQUIVO_DA_SESSAO_DO_ADMIN, pessoas, projetos, SENHA, URL_DO_BANCO } from "../e2e/dados";
import {
  criarSessao,
  entrar,
  garantirAdministradorInicial,
  usuarioDaSessao,
} from "../src/casos-de-uso/acesso";
import { confirmarAtivacao, prepararAtivacao } from "../src/casos-de-uso/duas-etapas";
import { codigoTotp, deBase32, PASSO_DO_TOTP_MS } from "../src/casos-de-uso/segredos";
import type { Contexto, Mensagem } from "../src/casos-de-uso/contexto";
import { criarProjeto, vincularUsuario } from "../src/casos-de-uso/projetos";
import { convidarUsuario, definirSenhaComToken } from "../src/casos-de-uso/usuarios";
import { criarDb, migrar } from "../src/db";

const servidor = new Client({ connectionString: URL_DO_BANCO.replace(/\/[^/]+$/, "/postgres") });
await servidor.connect();
await servidor.query("DROP DATABASE IF EXISTS intervo_e2e WITH (FORCE)");
await servidor.query("CREATE DATABASE intervo_e2e");
await servidor.end();

const db = criarDb(URL_DO_BANCO);
await migrar(db);

const enviados: Mensagem[] = [];
const ctx: Contexto = {
  db,
  agora: () => new Date(),
  correio: { enviar: async (mensagem) => void enviados.push(mensagem) },
  urlBase: "http://localhost",
  // o preparo não mexe com anexos
  armazenamento: {
    gravar: async () => {},
    ler: async () => new Uint8Array(),
    apagar: async () => {},
  },
  limitesDeAnexo: { tamanhoMaximoEmBytes: 0, tiposAceitos: [] },
  segredoDaAplicacao: process.env.SEGREDO_DA_APLICACAO ?? "segredo-de-desenvolvimento",
};

await garantirAdministradorInicial(ctx, { ...pessoas.admin, senha: SENHA });
const sessao = await entrar(ctx, { email: pessoas.admin.email, senha: SENHA });
const admin = (await usuarioDaSessao(ctx, sessao.token))!;

async function convidar(pessoa: { email: string; nome: string }, papel: "desenvolvedor" | "negocio") {
  await convidarUsuario(ctx, admin, { ...pessoa, papel });
  const token = enviados.at(-1)!.texto.match(/token=([\w-]+)/)![1];
  await definirSenhaComToken(ctx, { token, senha: SENHA });
  const { token: daPessoa } = await entrar(ctx, { email: pessoa.email, senha: SENHA });
  return (await usuarioDaSessao(ctx, daPessoa))!;
}
// o Administrador é obrigado a ter duas etapas: ativa aqui, e os testes entram com uma sessão já pronta
const { chave } = await prepararAtivacao(ctx, admin);
await confirmarAtivacao(ctx, admin, codigoTotp(deBase32(chave), Math.floor(Date.now() / PASSO_DO_TOTP_MS)));
const sessaoDoAdmin = await criarSessao(ctx, admin.id);
mkdirSync(path.dirname(ARQUIVO_DA_SESSAO_DO_ADMIN), { recursive: true });
writeFileSync(ARQUIVO_DA_SESSAO_DO_ADMIN, sessaoDoAdmin.token);

const davi = await convidar(pessoas.davi, "desenvolvedor");
const nina = await convidar(pessoas.nina, "negocio");

for (const nome of Object.values(projetos)) {
  const projeto = await criarProjeto(ctx, admin, { nome, descricao: "", publico: true });
  for (const pessoa of [davi, nina]) {
    await vincularUsuario(ctx, admin, { usuarioId: pessoa.id, projetoId: projeto.id });
  }
}

await db.$client.end();
console.log("Banco de ponta a ponta preparado.");
