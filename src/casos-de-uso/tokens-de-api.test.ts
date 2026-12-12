import { expect, test } from "vitest";
import { atores } from "../../testes/atores";
import { contextoDeTeste } from "../../testes/contexto";
import { tokensDeApi } from "@/db/esquema";
import { NaoEncontrado } from "./contexto";
import { criarTokenDeApi, listarTokensDeApi, revogarTokenDeApi, usuarioDoTokenDeApi } from "./tokens-de-api";
import { desativarUsuario } from "./usuarios";

const { ctx, enviados } = contextoDeTeste();
const { administrador, usuarioDeNegocio } = atores(ctx, enviados);

test("o banco guarda só o hash; a lista não traz segredo; só o dono revoga", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const bia = await usuarioDeNegocio("Bia");
  const { token } = await criarTokenDeApi(ctx, nina, { nome: "  ERP  da   prefeitura ", escrita: true });

  const [guardado] = await ctx.db.select().from(tokensDeApi);
  expect(guardado.tokenHash).not.toContain(token);
  expect(JSON.stringify(guardado)).not.toContain(token.slice(8));
  const lista = await listarTokensDeApi(ctx, nina);
  expect(lista).toEqual([{ id: guardado.id, nome: "ERP da prefeitura", escrita: true, criadoEm: expect.any(Date), ultimoUsoEm: null }]);
  expect(await listarTokensDeApi(ctx, bia)).toEqual([]);

  await expect(revogarTokenDeApi(ctx, bia, guardado.id)).rejects.toThrow(NaoEncontrado);
  expect((await usuarioDoTokenDeApi(ctx, token))?.usuario.id).toBe(nina.id);
  await expect(criarTokenDeApi(ctx, nina, { nome: " ", escrita: false })).rejects.toThrow("Dê um nome");
});

test("o token de quem foi desativado deixa de valer", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const { token } = await criarTokenDeApi(ctx, nina, { nome: "Integração", escrita: false });
  await desativarUsuario(ctx, admin, nina.id);
  expect(await usuarioDoTokenDeApi(ctx, token)).toBeNull();
});
