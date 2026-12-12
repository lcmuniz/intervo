import { expect, test } from "vitest";
import { atores } from "../../testes/atores";
import { cenario } from "../../testes/cenario";
import { contextoDeTeste } from "../../testes/contexto";
import { gerarCsv, lerCsv } from "@/servidor/csv";
import { complementoDaExportacao, listarChamados } from "./chamados";
import { AcessoNegado } from "./contexto";
import { conferirImportacao, importar } from "./importacao";
import { listarBacklog } from "./itens";

const { ctx, enviados } = contextoDeTeste();
const { administrador, desenvolvedor, usuarioDeNegocio } = atores(ctx, enviados);
const { projetoCom, chamadoAceito } = cenario(ctx, administrador);

const CABECALHO = ["Número", "Título", "Tipo", "Urgência", "Status", "Solicitante", "Aberto em", "Descrição", "E-mail do Solicitante"];

test("um arquivo exportado reimporta sem erro, com os Chamados Abertos e numerados no Projeto", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const origem = await projetoCom("Portal", nina);
  const destino = await projetoCom("Portal novo", nina);
  await chamadoAceito(nina, destino.id, "Já existia");
  await chamadoAceito(nina, origem.id, "Guia; com \"aspas\"");
  await chamadoAceito(nina, origem.id, "=SOMA(A1)");

  const lista = await listarChamados(ctx, admin, origem.id);
  const complemento = await complementoDaExportacao(ctx, lista.map((c) => c.id));
  const csv = gerarCsv(
    CABECALHO,
    lista.map((c) => [c.numero, c.titulo, "Problema", "Alta", "Em análise", c.solicitante, "2026-01-01", complemento.get(c.id)!.descricao, complemento.get(c.id)!.email]),
  );

  expect(await conferirImportacao(ctx, admin, destino.id, lerCsv(csv))).toEqual({ tipo: "chamados", linhas: 2, erros: [] });
  expect(await importar(ctx, admin, destino.id, lerCsv(csv))).toEqual({ tipo: "chamados", criados: 2 });
  const importados = await listarChamados(ctx, admin, destino.id);
  expect(importados.map((c) => [c.numero, c.titulo, c.status]).sort()).toEqual([
    [1, "Já existia", "em_analise"],
    [2, expect.any(String), "aberto"],
    [3, expect.any(String), "aberto"],
  ]);
  expect(importados.map((c) => c.titulo)).toEqual(expect.arrayContaining(['Guia; com "aspas"', "=SOMA(A1)"]));
});

test("uma linha inválida aparece na prévia e impede a gravação de todas", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);
  const tabela = [
    CABECALHO,
    ["", "Certo", "Problema", "Média", "", "", "", "Tela em branco.", nina.email.toUpperCase()],
    ["", "Sem descrição", "Problema", "Média", "", "", "", "", nina.email],
    ["", "Desconhecido", "Problema", "Urgentíssima", "", "", "", "Algo.", "fulano@nada.teste"],
  ];

  expect((await conferirImportacao(ctx, admin, projeto.id, tabela)).erros).toEqual([
    { linha: 3, mensagem: "Informe a descrição." },
    { linha: 4, mensagem: "Nenhuma pessoa cadastrada com o e-mail fulano@nada.teste." },
  ]);
  await expect(importar(ctx, admin, projeto.id, tabela)).rejects.toThrow("2 linhas com erro");
  expect(await listarChamados(ctx, admin, projeto.id)).toEqual([]);
});

test("Itens entram no Backlog com tipo e pontos; Status e Onde são ignorados", async () => {
  const admin = await administrador();
  const projeto = await projetoCom("Portal");
  const tabela = lerCsv(
    gerarCsv(
      ["Item", "Onde", "Título", "Tipo", "Status", "Pontos", "Responsável", "Chamado", "Descrição"],
      [
        ["I-7", "Sprint #2", "Criar tabela", "Tarefa técnica", "Concluído", 3, "Davi", null, "Migração."],
        ["I-8", "Backlog", "Tela de guias", "História", "A fazer", null, null, null, ""],
      ],
    ),
  );
  expect(await importar(ctx, admin, projeto.id, tabela)).toEqual({ tipo: "itens", criados: 2 });
  expect((await listarBacklog(ctx, admin, projeto.id)).map((i) => [i.numero, i.titulo, i.tipo, i.status, i.pontos])).toEqual([
    [1, "Criar tabela", "tarefa_tecnica", "a_fazer", 3],
    [2, "Tela de guias", "historia", "a_fazer", null],
  ]);
});

test("só Administrador e Gerente importam; formato desconhecido é recusado", async () => {
  const admin = await administrador();
  const davi = await desenvolvedor("Davi");
  const projeto = await projetoCom("Portal", davi);
  await expect(conferirImportacao(ctx, davi, projeto.id, [["Item", "Título", "Tipo"], ["", "X", "História"]])).rejects.toThrow(AcessoNegado);
  await expect(conferirImportacao(ctx, admin, projeto.id, [["Nome", "Idade"], ["a", "1"]])).rejects.toThrow("formato da exportação");
});
