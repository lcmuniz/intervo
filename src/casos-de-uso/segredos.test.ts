import { expect, test } from "vitest";
import { carimbarInstante, lerCarimbo } from "./segredos";

const instante = new Date("2026-01-05T12:00:00Z");

test("o carimbo devolve o instante só com o mesmo segredo e sem adulteração", () => {
  const carimbo = carimbarInstante("segredo", instante);

  expect(lerCarimbo("segredo", carimbo)).toEqual(instante);
  expect(lerCarimbo("outro-segredo", carimbo)).toBeNull();
  const [, assinatura] = carimbo.split(".");
  expect(lerCarimbo("segredo", `${instante.getTime() - 60_000}.${assinatura}`)).toBeNull();
  expect(lerCarimbo("segredo", "")).toBeNull();
  expect(lerCarimbo("segredo", "abc.def")).toBeNull();
});
