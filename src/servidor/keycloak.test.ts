import { createHash } from "node:crypto";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { concluirLogin, enderecoDeSaida, iniciarLogin, usaKeycloak } from "./keycloak";

vi.mock("server-only", () => ({}));

const REALM = "https://kc.teste/realms/r";
const BASE = "https://intervo.teste";
let trocas: URLSearchParams[];

beforeEach(() => {
  trocas = [];
  vi.stubEnv("KEYCLOAK_URL", `${REALM}/`);
  vi.stubEnv("KEYCLOAK_CLIENT_ID", "intervo");
  vi.stubEnv("KEYCLOAK_CLIENT_SECRET", "segredo");
  vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
    if (url === `${REALM}/.well-known/openid-configuration`) {
      return Response.json({
        authorization_endpoint: `${REALM}/auth`,
        token_endpoint: `${REALM}/token`,
        userinfo_endpoint: `${REALM}/userinfo`,
        end_session_endpoint: `${REALM}/logout`,
      });
    }
    if (url === `${REALM}/token`) {
      trocas.push(init!.body as URLSearchParams);
      return Response.json({ access_token: "acesso" });
    }
    if (url === `${REALM}/userinfo`) return Response.json({ email: "davi@exemplo.com", email_verified: "true" });
    return new Response(null, { status: 404 });
  });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

test("sem KEYCLOAK_URL vale a senha; configuração pela metade é erro", () => {
  expect(usaKeycloak()).toBe(true);
  vi.stubEnv("KEYCLOAK_CLIENT_SECRET", "");
  expect(() => usaKeycloak()).toThrow(/KEYCLOAK_CLIENT_SECRET/);
  vi.stubEnv("KEYCLOAK_URL", "");
  expect(usaKeycloak()).toBe(false);
});

test("a ida leva o desafio do verificador que a volta apresenta", async () => {
  const { destino, pedido } = await iniciarLogin(BASE);
  const ida = new URL(destino).searchParams;
  expect(ida.get("redirect_uri")).toBe(`${BASE}/entrar/keycloak`);

  const retorno = new URLSearchParams({ code: "abc", state: ida.get("state")! });
  // só o booleano true vale como verificado
  expect(await concluirLogin(BASE, retorno, pedido)).toEqual({ email: "davi@exemplo.com", emailVerificado: false });
  const verificador = trocas[0].get("code_verifier")!;
  expect(createHash("sha256").update(verificador).digest("base64url")).toBe(ida.get("code_challenge"));
});

test("a volta sem o pedido deste navegador é recusada antes de trocar o código", async () => {
  const { pedido } = await iniciarLogin(BASE);
  const forjado = new URLSearchParams({ code: "abc", state: "outro" });
  await expect(concluirLogin(BASE, forjado, pedido)).rejects.toThrow(/recusado/);
  await expect(concluirLogin(BASE, forjado, undefined)).rejects.toThrow(/recusado/);
  await expect(concluirLogin(BASE, new URLSearchParams({ error: "access_denied" }), pedido)).rejects.toThrow(/recusado/);
  expect(trocas).toEqual([]);
});

test("a saída passa pelo Keycloak e, com ele fora do ar, volta ao login", async () => {
  expect(await enderecoDeSaida(BASE)).toMatch(/^https:\/\/kc\.teste\/realms\/r\/logout\?client_id=intervo&/);
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubGlobal("fetch", () => Promise.reject(new Error("fora do ar")));
  expect(await enderecoDeSaida(BASE)).toBe("/entrar");
});
