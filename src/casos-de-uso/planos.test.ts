import { eq } from "drizzle-orm";
import { expect, test } from "vitest";
import { organizacoes } from "@/db/esquema";
import { atores } from "../../testes/atores";
import { cenario } from "../../testes/cenario";
import { contextoDeTeste } from "../../testes/contexto";
import { abrirChamadoExterno } from "./chamado-externo";
import { contarUsuarios, limiteDeUsuarios } from "./planos";
import { convidarUsuario, desativarUsuario, listarUsuarios, reativarUsuario } from "./usuarios";

const { ctx, enviados } = contextoDeTeste();
const { administrador } = atores(ctx, enviados, { organizacao: "Alfa" });

/** Organização ativa no Plano de 5 usuários, já com o Administrador e mais `outros` convites. */
async function noPlanoDe5(outros: number) {
  const ana = await administrador();
  await ctx.db.update(organizacoes).set({ situacao: "ativa", plano: "ate-5" }).where(eq(organizacoes.id, ana.organizacaoId));
  for (let i = 1; i <= outros; i++) await convidarUsuario(ctx, ana, convite(i));
  return ana;
}
const convite = (i: number) => ({ email: `p${i}@alfa.com`, nome: `Pessoa ${i}`, papel: "desenvolvedor" as const });

test("limite por situação: dedicada sem limite, teste e sem Plano no maior, assinada no próprio Plano", () => {
  expect(limiteDeUsuarios({ situacao: "dedicada", plano: null })).toBe(Infinity);
  expect(limiteDeUsuarios({ situacao: "teste", plano: null })).toBe(50);
  expect(limiteDeUsuarios({ situacao: "ativa", plano: "ate-20" })).toBe(20);
  expect(limiteDeUsuarios({ situacao: "inadimplente", plano: "ate-5" })).toBe(5);
});

test("no limite, o convite é recusado com o Plano que comporta; reenviar convite pendente continua valendo", async () => {
  const ana = await noPlanoDe5(4);
  await expect(convidarUsuario(ctx, ana, convite(5))).rejects.toThrow(
    "Sua organização chegou ao limite de 5 usuários. Para ter mais, mude para o Plano Até 20 usuários.",
  );
  await expect(convidarUsuario(ctx, ana, convite(4))).resolves.toBeTruthy();
});

test("Solicitantes externos não contam, mas contam quando viram conta", async () => {
  const ana = await noPlanoDe5(4);
  const projeto = await cenario(ctx, administrador).projetoCom("Portal");
  await abrirChamadoExterno(ctx, {
    projetoId: projeto.id,
    nome: "Paula",
    email: "paula@cliente.com",
    titulo: "Boleto",
    descricao: "Não abre.",
    tipo: "problema",
    urgencia: "media",
  });
  expect(await contarUsuarios(ctx, ana.organizacaoId)).toBe(5);
  await expect(convidarUsuario(ctx, ana, { ...convite(9), email: "paula@cliente.com" })).rejects.toThrow("limite de 5");
});

test("reativar também respeita o limite; desativar libera a vaga", async () => {
  const ana = await noPlanoDe5(4);
  const [p1] = (await listarUsuarios(ctx, ana)).filter((u) => u.email === "p1@alfa.com");
  await desativarUsuario(ctx, ana, p1.id);
  await convidarUsuario(ctx, ana, convite(5));
  await expect(reativarUsuario(ctx, ana, p1.id)).rejects.toThrow("limite de 5");
});
