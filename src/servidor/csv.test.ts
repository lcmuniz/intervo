import { expect, test } from "vitest";
import { gerarCsv, lerCsv } from "./csv";

test("gera CSV com BOM, ponto e vírgula e CRLF, escapando o que precisa", () => {
  expect(
    gerarCsv(
      ["Número", "Título"],
      [
        [1, "Simples"],
        [2, 'Com ; e "aspas"'],
        [3, "Duas\nlinhas"],
        [4, null],
      ],
    ),
  ).toBe('﻿Número;Título\r\n1;Simples\r\n2;"Com ; e ""aspas"""\r\n3;"Duas\nlinhas"\r\n4;\r\n');
});

test.each([
  ["=1+1", "'=1+1"],
  ["+55 11", "'+55 11"],
  ["-2", "'-2"],
  ["@SOMA(A1)", "'@SOMA(A1)"],
  ["=HYPERLINK(\"x\";\"y\")", "\"'=HYPERLINK(\"\"x\"\";\"\"y\"\")\""],
  ["Texto - com hífen", "Texto - com hífen"],
])("neutraliza fórmula em %s", (valor, esperado) => {
  expect(gerarCsv(["A"], [[valor]])).toBe(`﻿A\r\n${esperado}\r\n`);
});

test("lê de volta o que gerarCsv gera, com ou sem BOM", () => {
  const linhas = [
    ["Número", "Título"],
    ["2", 'Com ; e "aspas"'],
    ["3", "Duas\nlinhas"],
    ["4", "=1+1"],
    ["5", ""],
  ];
  const gerado = gerarCsv(linhas[0], linhas.slice(1));
  expect(lerCsv(gerado)).toEqual(linhas);
  expect(lerCsv(gerado.slice(1).replace(/\r\n/g, "\n"))).toEqual(linhas);
  expect(lerCsv("A;B\n\n1;2")).toEqual([["A", "B"], ["1", "2"]]);
});
