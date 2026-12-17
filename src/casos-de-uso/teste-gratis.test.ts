import { eq } from "drizzle-orm";
import { expect, test } from "vitest";
import { organizacoes } from "@/db/esquema";
import { atores } from "../../testes/atores";
import { contextoDeTeste } from "../../testes/contexto";
import { usuarioDaSessao } from "./acesso";
import { criarConta } from "./cadastro";
import { diasRestantesDoTeste, encerrarTestes } from "./teste-gratis";

const { ctx: base, enviados, avancarDias, avancarHoras } = contextoDeTeste();
const ctx = { ...base, cadastroPublico: true };
const daCasa = atores(base, enviados);

async function emTeste() {
  const sessao = await criarConta(ctx, {
    organizacao: "Câmara",
    nome: "Rita",
    email: "rita@camara.gov.br",
    senha: "senha-da-rita",
    aceitouOsTermos: true,
  });
  enviados.length = 0;
  return (await usuarioDaSessao(ctx, sessao!.token))!;
}

const situacao = async (id: string) =>
  (await ctx.db.select().from(organizacoes).where(eq(organizacoes.id, id)))[0];

test("o Administrador em teste vê os dias que faltam; os demais, não", async () => {
  const rita = await emTeste();
  expect(await diasRestantesDoTeste(ctx, rita)).toBe(14);
  avancarHoras(13 * 24 + 1);
  expect(await diasRestantesDoTeste(ctx, rita)).toBe(1);
  expect(await diasRestantesDoTeste(ctx, await daCasa.administrador())).toBeNull();
  expect(await diasRestantesDoTeste(ctx, { ...rita, papel: "gerente" })).toBeNull();
});

test("avisa 3 dias antes uma vez só e, no fim, suspende e avisa de novo", async () => {
  const rita = await emTeste();
  const dedicada = await daCasa.administrador();

  avancarDias(10);
  expect(await encerrarTestes(ctx)).toEqual({ avisadas: 0, suspensas: 0 });
  avancarDias(1);
  expect(await encerrarTestes(ctx)).toEqual({ avisadas: 1, suspensas: 0 });
  expect(await encerrarTestes(ctx)).toEqual({ avisadas: 0, suspensas: 0 });
  expect(enviados.map((m) => m.assunto)).toEqual(["Faltam 3 dias do seu Teste grátis do Intervo"]);

  avancarDias(3);
  expect(await encerrarTestes(ctx)).toEqual({ avisadas: 0, suspensas: 1 });
  expect(await encerrarTestes(ctx)).toEqual({ avisadas: 0, suspensas: 0 });
  expect(enviados.at(-1)).toMatchObject({ para: "rita@camara.gov.br", assunto: "Seu Teste grátis do Intervo terminou" });
  expect((await situacao(rita.organizacaoId)).situacao).toBe("suspensa");
  expect((await situacao(dedicada.organizacaoId)).situacao).toBe("dedicada");
  expect(await diasRestantesDoTeste(ctx, rita)).toBeNull();
});
