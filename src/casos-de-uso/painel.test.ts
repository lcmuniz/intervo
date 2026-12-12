import { expect, test } from "vitest";
import { atores } from "../../testes/atores";
import { cenario } from "../../testes/cenario";
import { contextoDeTeste } from "../../testes/contexto";
import { abrirChamado, listarChamados } from "./chamados";
import { AcessoNegado } from "./contexto";
import { aceitarHomologacao } from "./homologacao";
import { obterPainel } from "./painel";
import { mudarStatusDoItem } from "./quadro";
import { criarSprint, iniciarSprint, moverItemParaSprint } from "./sprints";
import { listarChamadosAguardandoTriagem } from "./triagem";

const { ctx, enviados, avancarHoras, avancarDias } = contextoDeTeste();
const { administrador, gerente, desenvolvedor, usuarioDeNegocio } = atores(ctx, enviados);
const { projetoCom, chamadoAceito, item } = cenario(ctx, administrador);

test("o Administrador vê todos os Projetos, o Gerente só os seus e os demais papéis não entram", async () => {
  const admin = await administrador();
  const gil = await gerente("Gil");
  const davi = await desenvolvedor("Davi");
  await projetoCom("Portal", gil, davi);
  await projetoCom("Folha");

  expect((await obterPainel(ctx, admin)).map((p) => p.nome)).toEqual(["Folha", "Portal"]);
  expect((await obterPainel(ctx, gil)).map((p) => p.nome)).toEqual(["Portal"]);
  await expect(obterPainel(ctx, davi)).rejects.toThrow(AcessoNegado);
});

test("as contagens batem com as listas que cada número abre", async () => {
  const gil = await gerente("Gil");
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", gil, nina);
  const abrir = (urgencia: "alta" | "baixa") =>
    abrirChamado(ctx, nina, {
      projetoId: projeto.id,
      titulo: `Chamado ${urgencia}`,
      descricao: "Detalhes.",
      tipo: "problema",
      urgencia,
    });
  await abrir("alta");
  avancarDias(2);
  await abrir("baixa");
  await chamadoAceito(nina, projeto.id);
  avancarHoras(60);

  const [painel] = await obterPainel(ctx, gil);
  const lista = (filtro: object) => listarChamados(ctx, gil, projeto.id, filtro).then((l) => l.length);
  expect(painel).toMatchObject({ triagem: 2, parados: 1, metasPerto: 2, metasEstouradas: 1 });
  expect(painel.triagem).toBe((await listarChamadosAguardandoTriagem(ctx, gil)).length);
  expect(painel.parados).toBe(await lista({ parados: true }));
  expect(painel.metasEstouradas).toBe(await lista({ prazo: "estourada" }));
  expect(painel.metasPerto).toBe(await lista({ prazo: "perto" }));
});

test("mostra a Sprint ativa com o progresso e as últimas avaliações da Homologação", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);
  const chamadoId = await chamadoAceito(nina, projeto.id);
  const feito = await item(projeto.id, "Corrigir tela", chamadoId);
  const pendente = await item(projeto.id, "Revisar textos");
  const sprint = await criarSprint(ctx, admin, { projetoId: projeto.id, inicio: "2026-02-02", fim: "2026-02-13" });
  await moverItemParaSprint(ctx, admin, feito, sprint.id);
  await moverItemParaSprint(ctx, admin, pendente, sprint.id);
  await iniciarSprint(ctx, admin, sprint.id);
  await mudarStatusDoItem(ctx, admin, feito, "concluido");
  await aceitarHomologacao(ctx, nina, chamadoId, { nota: 5, comentario: "Resolvido." });

  const [painel] = await obterPainel(ctx, admin);

  expect(painel.sprintAtiva).toEqual({ nome: "Sprint #1", fim: "2026-02-13", progresso: 50 });
  expect(painel.avaliacoes).toMatchObject([{ id: chamadoId, numero: 1, nota: 5, comentario: "Resolvido." }]);
});
