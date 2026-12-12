import { expect, test } from "vitest";
import { atores } from "../../testes/atores";
import { cenario } from "../../testes/cenario";
import { contextoDeTeste } from "../../testes/contexto";
import { abrirChamado, obterChamado } from "./chamados";
import { AcessoNegado } from "./contexto";
import { criarProjeto } from "./projetos";
import { aceitarChamado, listarChamadosAguardandoTriagem, recusarChamado } from "./triagem";
import { convidarUsuario } from "./usuarios";

const { ctx, enviados } = contextoDeTeste();
const { administrador, gerente, desenvolvedor, usuarioDeNegocio } = atores(ctx, enviados);
const { projetoCom } = cenario(ctx, administrador);

const pedido = { titulo: "Pedido", descricao: "x", tipo: "funcionalidade", urgencia: "baixa" } as const;

test("o Gerente faz a Triagem dos Chamados dos Projetos a que está vinculado", async () => {
  const gil = await gerente();
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", gil, nina);
  const aceito = await abrirChamado(ctx, nina, { ...pedido, projetoId: projeto.id });
  const recusado = await abrirChamado(ctx, nina, { ...pedido, projetoId: projeto.id, titulo: "Outro" });

  expect((await listarChamadosAguardandoTriagem(ctx, gil)).map((c) => c.id)).toEqual([
    aceito.id,
    recusado.id,
  ]);
  expect((await obterChamado(ctx, gil, aceito.id)).podeTriar).toBe(true);
  await aceitarChamado(ctx, gil, aceito.id);
  await recusarChamado(ctx, gil, recusado.id, { motivo: "Fora do escopo." });

  expect((await obterChamado(ctx, nina, aceito.id)).status).toBe("em_analise");
  expect(await obterChamado(ctx, gil, recusado.id)).toMatchObject({
    status: "recusado",
    podeReabrir: true,
  });
  expect(await listarChamadosAguardandoTriagem(ctx, gil)).toEqual([]);
});

test("o Gerente não vê nem tria Chamados de Projeto a que não está vinculado", async () => {
  const gil = await gerente();
  const nina = await usuarioDeNegocio("Nina");
  await projetoCom("Do Gil", gil);
  const alheio = await projetoCom("Alheio", nina);
  const { id } = await abrirChamado(ctx, nina, { ...pedido, projetoId: alheio.id });

  expect(await listarChamadosAguardandoTriagem(ctx, gil)).toEqual([]);
  await expect(aceitarChamado(ctx, gil, id)).rejects.toThrow(AcessoNegado);
  // o Administrador continua vendo tudo
  expect(await listarChamadosAguardandoTriagem(ctx, await administrador())).toHaveLength(1);
});

test("o Gerente não cria Projetos nem convida pessoas; o Desenvolvedor não faz Triagem", async () => {
  const gil = await gerente();
  const davi = await desenvolvedor("Davi");

  await expect(criarProjeto(ctx, gil, { nome: "Novo", descricao: "" })).rejects.toThrow(AcessoNegado);
  await expect(
    convidarUsuario(ctx, gil, { nome: "Zé", email: "ze@exemplo.com", papel: "negocio" }),
  ).rejects.toThrow(AcessoNegado);
  await expect(listarChamadosAguardandoTriagem(ctx, davi)).rejects.toThrow(AcessoNegado);
});
