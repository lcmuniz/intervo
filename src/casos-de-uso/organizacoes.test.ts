import { and, eq } from "drizzle-orm";
import { expect, test } from "vitest";
import { organizacoes, projetos, usuarios } from "@/db/esquema";
import { atores, SENHA } from "../../testes/atores";
import { cenario } from "../../testes/cenario";
import { contextoDeTeste } from "../../testes/contexto";
import { CredenciaisInvalidas, entrar, usuarioDaSessao, usuarioDoSistema } from "./acesso";
import { abrirChamadoExterno } from "./chamado-externo";
import { nomearOrganizacaoInicial, organizacaoInicial, slugDoNome } from "./organizacoes";
import { convidarUsuario } from "./usuarios";

const { ctx, enviados } = contextoDeTeste();
const daCasa = atores(ctx, enviados);
const daOutra = atores(ctx, enviados, { organizacao: "Prefeitura de Exemplo" });
const projetosDaCasa = cenario(ctx, daCasa.administrador);
const projetosDaOutra = cenario(ctx, daOutra.administrador);

const pedido = (projetoId: string) =>
  abrirChamadoExterno(ctx, {
    projetoId,
    nome: "Paula Pública",
    email: "paula@cliente.com",
    titulo: "Boleto não abre",
    descricao: "Nada acontece.",
    tipo: "problema",
    urgencia: "media",
  });

test("a sessão carrega a Organização de quem entrou", async () => {
  const ana = await daCasa.administrador();
  const outra = await daOutra.administrador();
  expect(ana.organizacaoId).toBe((await organizacaoInicial(ctx)).id);
  expect(outra.organizacaoId).not.toBe(ana.organizacaoId);
});

test("o Projeto nasce na Organização de quem o cria", async () => {
  const outra = await daOutra.administrador();
  const projeto = await projetosDaOutra.projetoCom("Portal");
  const [linha] = await ctx.db.select().from(projetos).where(eq(projetos.id, projeto.id));
  expect(linha.organizacaoId).toBe(outra.organizacaoId);
});

test("o mesmo e-mail vira um Solicitante externo em cada Organização", async () => {
  await pedido((await projetosDaCasa.projetoCom("Casa")).id);
  await pedido((await projetosDaOutra.projetoCom("Outra")).id);
  const externos = await ctx.db
    .select({ organizacaoId: usuarios.organizacaoId })
    .from(usuarios)
    .where(and(eq(usuarios.email, "paula@cliente.com"), eq(usuarios.papel, "externo")));
  expect(new Set(externos.map((e) => e.organizacaoId)).size).toBe(2);
});

test("conta numa Organização não impede o e-mail de abrir Chamado externo em outra", async () => {
  const outra = await daOutra.administrador();
  await convidarUsuario(ctx, outra, { email: "paula@cliente.com", nome: "Paula", papel: "negocio" });
  await expect(pedido((await projetosDaCasa.projetoCom("Casa")).id)).resolves.toBeTruthy();
  await expect(pedido((await projetosDaOutra.projetoCom("Outra")).id)).rejects.toThrow("já tem cadastro");
});

test("e-mail de conta é único na instalação, mesmo com o convite ainda pendente", async () => {
  await convidarUsuario(ctx, await daOutra.administrador(), { email: "rui@cliente.com", nome: "Rui", papel: "gerente" });
  await expect(
    convidarUsuario(ctx, await daCasa.administrador(), { email: "rui@cliente.com", nome: "Rui", papel: "gerente" }),
  ).rejects.toThrow("Já existe um usuário com este e-mail.");
});

test("Solicitante externo da mesma Organização passa a ter conta pelo convite, no mesmo registro", async () => {
  const projeto = await projetosDaCasa.projetoCom("Casa");
  await pedido(projeto.id);
  const [externo] = await ctx.db.select().from(usuarios).where(eq(usuarios.email, "paula@cliente.com"));
  await convidarUsuario(ctx, await daCasa.administrador(), { email: "paula@cliente.com", nome: "Paula", papel: "negocio" });
  const [conta] = await ctx.db.select().from(usuarios).where(eq(usuarios.email, "paula@cliente.com"));
  expect(conta.id).toBe(externo.id);
  expect(conta.papel).toBe("negocio");
});

test("login ignora Solicitante externo com o mesmo e-mail de uma conta", async () => {
  await pedido((await projetosDaOutra.projetoCom("Outra")).id);
  const ana = await daCasa.administrador();
  await expect(entrar(ctx, { email: "paula@cliente.com", senha: SENHA })).rejects.toThrow(CredenciaisInvalidas);
  const { token } = await entrar(ctx, { email: ana.email, senha: SENHA });
  expect((await usuarioDaSessao(ctx, token))?.id).toBe(ana.id);
});

test("cada Organização tem o seu usuário de sistema", async () => {
  const identidade = { email: "sistema@intervo.invalid", username: "sistema", nome: "Intervo" };
  const daCasaId = (await daCasa.administrador()).organizacaoId;
  const daOutraId = (await daOutra.administrador()).organizacaoId;
  const a = await usuarioDoSistema(ctx, daCasaId, identidade);
  const b = await usuarioDoSistema(ctx, daOutraId, identidade);
  expect(a.id).not.toBe(b.id);
  expect((await usuarioDoSistema(ctx, daCasaId, identidade)).id).toBe(a.id);
  expect(b.organizacaoId).toBe(daOutraId);
});

test("ORGANIZACAO_NOME nomeia a Organização criada pela migração, uma vez só", async () => {
  await ctx.db.insert(organizacoes).values({ nome: "Minha organização", slug: "minha-organizacao", situacao: "dedicada" });
  await nomearOrganizacaoInicial(ctx, "Secretaria de Saúde");
  await nomearOrganizacaoInicial(ctx, "Outro nome");
  const [org] = await ctx.db.select().from(organizacoes);
  expect(org).toMatchObject({ nome: "Secretaria de Saúde", slug: "secretaria-de-saude", situacao: "dedicada" });
});

test("slug sem acentos nem pontuação", () => {
  expect(slugDoNome("  Câmara Municipal de São Luís!  ")).toBe("camara-municipal-de-sao-luis");
  expect(slugDoNome("¿?")).toBe("organizacao");
});
