import { expect, test } from "vitest";
import { gerarCsv } from "./csv";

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
