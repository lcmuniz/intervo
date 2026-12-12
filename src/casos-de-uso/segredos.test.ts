import { expect, test } from "vitest";
import {
  carimbarInstante,
  cifrar,
  codigoTotp,
  deBase32,
  decifrar,
  lerCarimbo,
  paraBase32,
} from "./segredos";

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

test("o TOTP confere com os vetores da RFC 6238, em 6 dígitos", () => {
  const segredo = Buffer.from("12345678901234567890");
  expect(codigoTotp(segredo, Math.floor(59 / 30))).toBe("287082");
  expect(codigoTotp(segredo, Math.floor(1111111109 / 30))).toBe("081804");
  expect(codigoTotp(segredo, Math.floor(20000000000 / 30))).toBe("353130");
});

test("o Base32 segue a RFC 4648, sem preenchimento", () => {
  expect(paraBase32(Buffer.from("foobar"))).toBe("MZXW6YTBOI");
  expect(paraBase32(Buffer.from("f"))).toBe("MY");
  expect(Buffer.from(deBase32("MZXW 6YTB OI")).toString()).toBe("foobar");
});

test("o cifrado só se abre com o mesmo segredo e sem adulteração", () => {
  const cifrado = cifrar("segredo", Buffer.from("chave do autenticador"));

  expect(decifrar("segredo", cifrado).toString()).toBe("chave do autenticador");
  expect(() => decifrar("outro-segredo", cifrado)).toThrow();
  const [iv, etiqueta, corpo] = cifrado.split(".");
  expect(() => decifrar("segredo", [iv, etiqueta, corpo.slice(0, -2) + "AA"].join("."))).toThrow();
});
