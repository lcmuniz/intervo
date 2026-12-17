import { eq, sql } from "drizzle-orm";
import { expect, test } from "vitest";
import { organizacoes } from "@/db/esquema";
import { atores } from "../../testes/atores";
import { cenario } from "../../testes/cenario";
import { contextoDeTeste } from "../../testes/contexto";
import { abrirChamado } from "./chamados";
import { abrirChamadoExterno } from "./chamado-externo";
import { comentar } from "./comentarios";
import { adicionarBloqueio } from "./bloqueios";
import { criarEpico } from "./epicos";
import { apagarOrganizacoesSuspensas } from "./exclusao";
import { criarItem } from "./itens";
import { criarSprint } from "./sprints";
import { criarTokenDeApi } from "./tokens-de-api";

const { ctx, enviados, chavesGravadas, avancarDias } = contextoDeTeste();
const arquivo = (nome: string) => ({ nome, tipo: "text/plain", dados: new TextEncoder().encode(nome) });

/** Uma Organização com um pouco de tudo: Chamados com anexos, comentários, Itens, bloqueio, Épico, Sprint e token. */
async function povoar(nome: string) {
  const time = atores(ctx, enviados, { organizacao: nome });
  const admin = await time.administrador();
  const nina = await time.usuarioDeNegocio();
  const davi = await time.desenvolvedor();
  const projeto = await cenario(ctx, time.administrador).projetoCom(`Portal ${nome}`, nina, davi);
  const chamado = await abrirChamado(ctx, nina, {
    projetoId: projeto.id,
    titulo: "Erro",
    descricao: "Tela em branco.",
    tipo: "problema",
    urgencia: "alta",
    anexos: [arquivo("tela.txt")],
  });
  await comentar(ctx, davi, chamado.id, { texto: "Vendo @nina", anexos: [arquivo("log.txt")] });
  await abrirChamadoExterno(ctx, {
    projetoId: projeto.id,
    nome: "Paula",
    email: "paula@cliente.com",
    titulo: "Boleto",
    descricao: "Não abre.",
    tipo: "problema",
    urgencia: "media",
  });
  await criarEpico(ctx, admin, { projetoId: projeto.id, titulo: "Épico", descricao: "" });
  await criarSprint(ctx, admin, { projetoId: projeto.id });
  const novo = (titulo: string) => criarItem(ctx, admin, { projetoId: projeto.id, titulo, descricao: "", tipo: "tarefa_tecnica" });
  const a = await novo("A");
  const b = await novo("B");
  await adicionarBloqueio(ctx, admin, a.id, b.numero);
  await criarTokenDeApi(ctx, davi, { nome: "CI", escrita: false });
  return admin.organizacaoId;
}

async function contagens() {
  const tabelas = await ctx.db.execute<{ tablename: string }>(
    sql`select tablename from pg_tables where schemaname = 'public' and tablename not in ('tentativas', '__drizzle_migrations')`,
  );
  const total: Record<string, number> = {};
  for (const { tablename } of tabelas.rows) {
    const r = await ctx.db.execute<{ n: number }>(sql`select count(*)::int as n from ${sql.identifier(tablename)}`);
    total[tablename] = r.rows[0].n;
  }
  return total;
}

const suspender = (id: string) =>
  ctx.db.update(organizacoes).set({ situacao: "suspensa", suspensaEm: ctx.agora() }).where(eq(organizacoes.id, id));

test("avisa aos 83 dias de suspensa e apaga aos 90 tudo da Organização, arquivos incluídos; a outra fica intacta", async () => {
  await povoar("Beta");
  const antes = await contagens();
  const arquivosAntes = chavesGravadas().length;
  const alfa = await povoar("Alfa");
  expect(chavesGravadas().length).toBeGreaterThan(arquivosAntes);
  await suspender(alfa);
  enviados.length = 0;

  avancarDias(82);
  expect(await apagarOrganizacoesSuspensas(ctx)).toEqual({ avisadas: 0, apagadas: 0 });
  avancarDias(1);
  expect(await apagarOrganizacoesSuspensas(ctx)).toEqual({ avisadas: 1, apagadas: 0 });
  expect(await apagarOrganizacoesSuspensas(ctx)).toEqual({ avisadas: 0, apagadas: 0 });
  expect(enviados).toMatchObject([
    { para: "admin@alfa.exemplo.com", assunto: "Os dados da sua organização no Intervo serão apagados" },
  ]);

  avancarDias(7);
  expect(await apagarOrganizacoesSuspensas(ctx)).toEqual({ avisadas: 0, apagadas: 1 });
  expect(await contagens()).toEqual(antes);
  expect(chavesGravadas()).toHaveLength(arquivosAntes);
});

test("sem o aviso, não apaga: o job parado não pula os 7 dias; quem volta a pagar sai da fila", async () => {
  const alfa = await povoar("Alfa");
  await suspender(alfa);
  avancarDias(120);
  expect(await apagarOrganizacoesSuspensas(ctx)).toEqual({ avisadas: 1, apagadas: 0 });
  avancarDias(6);
  expect(await apagarOrganizacoesSuspensas(ctx)).toEqual({ avisadas: 0, apagadas: 0 });

  await ctx.db
    .update(organizacoes)
    .set({ situacao: "ativa", suspensaEm: null, avisoDeExclusaoEm: null })
    .where(eq(organizacoes.id, alfa));
  avancarDias(30);
  expect(await apagarOrganizacoesSuspensas(ctx)).toEqual({ avisadas: 0, apagadas: 0 });
  expect(await ctx.db.select().from(organizacoes).where(eq(organizacoes.id, alfa))).toHaveLength(1);
});
