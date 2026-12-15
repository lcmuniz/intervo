import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";
import { papel } from "@/db/esquema";
import { topicoDaTela } from "./da-tela";
import { secoesDoPapel, topicos, topicosDoPapel } from "./topicos";

const imagens = path.resolve(import.meta.dirname, "../../public/ajuda");

test("toda tela tem ajuda própria, e todo tópico pertence a alguma tela", () => {
  const telas = readdirSync(path.resolve(import.meta.dirname, "../app"), { recursive: true, encoding: "utf8" })
    .filter((arquivo) => path.basename(arquivo) === "page.tsx")
    // tira os grupos de rota e troca [id] por um valor
    .map((arquivo) => `/${path.dirname(arquivo)}`.replace(/\/\([^)]+\)/g, "").replace(/\[[^\]]+\]/g, "x").replace(/\/\.$/, "/") || "/")
    .filter((tela) => !tela.startsWith("/ajuda"));
  expect(telas.length).toBeGreaterThan(20);
  expect(telas.filter((tela) => !topicoDaTela(tela))).toEqual([]);
  expect(new Set(telas.map(topicoDaTela))).toEqual(new Set(Object.keys(topicos)));
  expect(topicoDaTela("/ajuda/gerente")).toBeNull();
});

test("nenhum papel recebe um tópico vazio", () => {
  for (const p of papel.enumValues) {
    for (const id of topicosDoPapel(p)) expect(secoesDoPapel(id, p), `${id} para ${p}`).not.toEqual([]);
  }
});

test("toda imagem citada existe, e nenhuma sobra", () => {
  const citadas = Object.values(topicos).flatMap((t) => t.secoes.flatMap((s) => (s.imagem ? [`${s.imagem.arquivo}.png`] : [])));
  expect(citadas.filter((arquivo) => !existsSync(path.join(imagens, arquivo)))).toEqual([]);
  expect(readdirSync(imagens).sort()).toEqual([...new Set(citadas)].sort());
});
