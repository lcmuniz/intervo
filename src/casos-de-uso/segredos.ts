import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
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

export const usernameDoEmail = (email: string) => normalizarEmail(email).split("@")[0] ?? "";
