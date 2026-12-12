import { expect, test } from "vitest";
import { dividirEmMencoes, extrairMencoes } from "./mencoes";

test.each([
  ["Oi @davi e @Ana.Souza, vejam.", ["davi", "ana.souza"]],
  ["@davi @davi @DAVI", ["davi"]],
  ["Falei com @davi.", ["davi"]],
  ["Mande para ana@exemplo.com", []],
  ["@a sozinho não é username", []],
  ["(@nina)", ["nina"]],
])("%s cita %o", (texto, esperado) => {
  expect(extrairMencoes(texto)).toEqual(esperado);
});

test("divide o texto destacando só as menções", () => {
  expect(dividirEmMencoes("Oi @davi, veja com ana@exemplo.com e @nina.")).toEqual([
    { texto: "Oi ", mencao: false },
    { texto: "@davi", mencao: true },
    { texto: ", veja com ana@exemplo.com e ", mencao: false },
    { texto: "@nina", mencao: true },
    { texto: ".", mencao: false },
  ]);
  expect(dividirEmMencoes("sem menção")).toEqual([{ texto: "sem menção", mencao: false }]);
});
