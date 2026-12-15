import "server-only";
import { createHash, randomBytes } from "node:crypto";

/** Guarda, entre a ida ao Keycloak e a volta, o que prova que a volta é deste navegador. */
export const COOKIE_DO_PEDIDO = "intervo_keycloak";

/** Sem KEYCLOAK_URL o login é por senha. Configuração pela metade é erro, para não cair em senha sem querer. */
function configuracao() {
  const { KEYCLOAK_URL: url, KEYCLOAK_CLIENT_ID: clientId, KEYCLOAK_CLIENT_SECRET: segredo } = process.env;
  if (!url) return null;
  if (!clientId || !segredo) {
    throw new Error("Com KEYCLOAK_URL, defina também KEYCLOAK_CLIENT_ID e KEYCLOAK_CLIENT_SECRET.");
  }
  return { url: url.replace(/\/+$/, ""), clientId, segredo };
}

export const usaKeycloak = () => configuracao() !== null;

function exigirConfiguracao() {
  const dados = configuracao();
  if (!dados) throw new Error("KEYCLOAK_URL não definida.");
  return dados;
}

async function buscarJson(url: string, init?: RequestInit) {
  const resposta = await fetch(url, { ...init, cache: "no-store", signal: AbortSignal.timeout(10_000) });
  if (!resposta.ok) throw new Error(`Keycloak respondeu ${resposta.status} em ${new URL(url).pathname}`);
  return resposta.json();
}

type Enderecos = {
  authorization_endpoint: string;
  token_endpoint: string;
  userinfo_endpoint: string;
  end_session_endpoint: string;
};

const descobrirEnderecos = (url: string): Promise<Enderecos> =>
  buscarJson(`${url}/.well-known/openid-configuration`);

const enderecoDeRetorno = (urlBase: string) => `${urlBase}/entrar/keycloak`;

/** Para onde mandar o navegador, e o pedido a guardar no cookie até a volta. */
export async function iniciarLogin(urlBase: string) {
  const { url, clientId } = exigirConfiguracao();
  const { authorization_endpoint } = await descobrirEnderecos(url);
  const state = randomBytes(32).toString("base64url");
  const verificador = randomBytes(32).toString("base64url");
  const destino = new URL(authorization_endpoint);
  destino.search = new URLSearchParams({
    response_type: "code",
    client_id: clientId,
    redirect_uri: enderecoDeRetorno(urlBase),
    scope: "openid email",
    state,
    code_challenge: createHash("sha256").update(verificador).digest("base64url"),
    code_challenge_method: "S256",
  }).toString();
  return { destino: destino.href, pedido: `${state}.${verificador}` };
}

/** Confere a volta do Keycloak e devolve quem entrou. Os dados vêm direto do servidor dele, nunca do navegador. */
export async function concluirLogin(urlBase: string, retorno: URLSearchParams, pedido: string | undefined) {
  const { url, clientId, segredo } = exigirConfiguracao();
  const [state, verificador] = pedido?.split(".") ?? [];
  const codigo = retorno.get("code");
  if (!state || !verificador || retorno.get("state") !== state || !codigo) {
    throw new Error(`Retorno do Keycloak recusado: ${retorno.get("error") ?? "pedido ausente ou diferente"}`);
  }
  const { token_endpoint, userinfo_endpoint } = await descobrirEnderecos(url);
  const { access_token } = await buscarJson(token_endpoint, {
    method: "POST",
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code: codigo,
      redirect_uri: enderecoDeRetorno(urlBase),
      client_id: clientId,
      client_secret: segredo,
      code_verifier: verificador,
    }),
  });
  const pessoa = await buscarJson(userinfo_endpoint, { headers: { Authorization: `Bearer ${access_token}` } });
  return {
    email: typeof pessoa.email === "string" ? pessoa.email : "",
    emailVerificado: pessoa.email_verified === true,
  };
}

/** Saída também do Keycloak; sem ela, o próximo clique em Entrar voltaria à mesma conta sem pedir senha. */
export async function enderecoDeSaida(urlBase: string) {
  if (!usaKeycloak()) return "/entrar";
  const { url, clientId } = exigirConfiguracao();
  try {
    const destino = new URL((await descobrirEnderecos(url)).end_session_endpoint);
    destino.search = new URLSearchParams({
      client_id: clientId,
      post_logout_redirect_uri: `${urlBase}/entrar`,
    }).toString();
    return destino.href;
  } catch (erro) {
    // a sessão do Intervo já foi encerrada: o Keycloak fora do ar não pode impedir a saída
    console.error("Falha ao sair do Keycloak", erro);
    return "/entrar";
  }
}
