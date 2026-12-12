import { createHash, createHmac, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scryptAsync = promisify(scrypt);

export async function gerarHashDaSenha(senha: string) {
  const sal = randomBytes(16);
  const hash = (await scryptAsync(senha, sal, 64)) as Buffer;
  return `${sal.toString("hex")}:${hash.toString("hex")}`;
}

// Hash de uma senha que ninguém tem: gasta o mesmo tempo quando não há senha a comparar.
const hashDeMentira = gerarHashDaSenha(randomBytes(32).toString("hex"));

/** `guardado` nulo (e-mail desconhecido ou convidado sem senha) nunca confere, mas custa o mesmo tempo. */
export async function senhaConfere(senha: string, guardado: string | null | undefined) {
  const [sal, hash] = (guardado ?? (await hashDeMentira))
    .split(":")
    .map((parte) => Buffer.from(parte, "hex"));
  const calculado = (await scryptAsync(senha, sal, 64)) as Buffer;
  return timingSafeEqual(calculado, hash) && guardado != null;
}

/** Token aleatório para sessão ou link de e-mail. Só o hash vai para o banco. */
export function gerarToken() {
  const token = randomBytes(32).toString("base64url");
  return { token, tokenHash: hashDoToken(token) };
}

export const hashDoToken = (token: string) =>
  createHash("sha256").update(token).digest("hex");

export const normalizarEmail = (email: string) => email.trim().toLowerCase();

export const normalizarUsername = (username: string) => username.trim().toLowerCase();

/** Sugere o username pela parte local do e-mail, sem acentos nem caracteres fora do padrão. */
export const usernameDoEmail = (email: string) =>
  normalizarEmail(email)
    .split("@")[0]
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9._-]/g, "");

const assinatura = (segredo: string, valor: string) =>
  createHmac("sha256", segredo).update(valor).digest("base64url");

/** Carimbo de quando um formulário foi entregue, assinado para que o cliente não o forje. */
export const carimbarInstante = (segredo: string, instante: Date) => {
  const valor = String(instante.getTime());
  return `${valor}.${assinatura(segredo, valor)}`;
};

/** O instante de um carimbo, ou null se ele for malformado ou a assinatura não conferir. */
export function lerCarimbo(segredo: string, carimbo: string): Date | null {
  const [valor, recebida] = carimbo.split(".");
  if (!/^\d{1,15}$/.test(valor ?? "") || !recebida) return null;
  const esperada = Buffer.from(assinatura(segredo, valor));
  const dada = Buffer.from(recebida);
  if (esperada.length !== dada.length || !timingSafeEqual(esperada, dada)) return null;
  return new Date(Number(valor));
}
