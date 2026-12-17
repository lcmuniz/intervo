import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
  scrypt,
  timingSafeEqual,
} from "node:crypto";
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

/** Valor com assinatura, para links que o destinatário não pode forjar (como a confirmação de e-mail). */
export const assinar = (segredo: string, valor: string) => `${valor}.${assinatura(segredo, valor)}`;

/** O valor de um texto assinado por `assinar`, ou null se a assinatura não conferir. */
export function lerAssinado(segredo: string, assinado: string): string | null {
  const ponto = assinado.lastIndexOf(".");
  if (ponto < 1) return null;
  const valor = assinado.slice(0, ponto);
  const esperada = Buffer.from(assinatura(segredo, valor));
  const dada = Buffer.from(assinado.slice(ponto + 1));
  if (esperada.length !== dada.length || !timingSafeEqual(esperada, dada)) return null;
  return valor;
}

const ALFABETO_BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

/** Base32 sem preenchimento (RFC 4648): o formato das chaves dos aplicativos autenticadores. */
export function paraBase32(dados: Uint8Array) {
  let bits = "";
  for (const byte of dados) bits += byte.toString(2).padStart(8, "0");
  let texto = "";
  for (let i = 0; i < bits.length; i += 5) {
    texto += ALFABETO_BASE32[parseInt(bits.slice(i, i + 5).padEnd(5, "0"), 2)];
  }
  return texto;
}

/** Desfaz `paraBase32`; ignora espaços, como os da chave mostrada em grupos de quatro. */
export function deBase32(texto: string) {
  const bits = [...texto.toUpperCase().replace(/\s/g, "")]
    .map((c) => ALFABETO_BASE32.indexOf(c).toString(2).padStart(5, "0"))
    .join("");
  return Uint8Array.from(bits.match(/.{8}/g) ?? [], (byte) => parseInt(byte, 2));
}

export const PASSO_DO_TOTP_MS = 30_000;

/** Código TOTP de 6 dígitos (RFC 6238, HMAC-SHA1) do passo dado, isto é, instante ÷ 30 s. */
export function codigoTotp(segredo: Uint8Array, passo: number) {
  const mensagem = Buffer.alloc(8);
  mensagem.writeBigUInt64BE(BigInt(passo));
  const hmac = createHmac("sha1", segredo).update(mensagem).digest();
  const inicio = hmac[hmac.length - 1] & 0xf;
  const numero = (hmac.readUInt32BE(inicio) & 0x7fffffff) % 1_000_000;
  return String(numero).padStart(6, "0");
}

// a chave de cifra vem do segredo da aplicação, separada do uso dele em assinaturas
const chaveDeCifra = (segredoDaAplicacao: string) =>
  createHash("sha256").update(`intervo:cifra:${segredoDaAplicacao}`).digest();

/** Cifra com AES-256-GCM: o resultado leva o vetor inicial e a etiqueta de autenticação. */
export function cifrar(segredoDaAplicacao: string, dados: Uint8Array) {
  const iv = randomBytes(12);
  const cifra = createCipheriv("aes-256-gcm", chaveDeCifra(segredoDaAplicacao), iv);
  const corpo = Buffer.concat([cifra.update(dados), cifra.final()]);
  return [iv, cifra.getAuthTag(), corpo].map((parte) => parte.toString("base64url")).join(".");
}

/** Desfaz `cifrar`. Lança erro se o texto foi adulterado ou cifrado com outro segredo. */
export function decifrar(segredoDaAplicacao: string, cifrado: string) {
  const [iv, etiqueta, corpo] = cifrado.split(".").map((parte) => Buffer.from(parte, "base64url"));
  const decifra = createDecipheriv("aes-256-gcm", chaveDeCifra(segredoDaAplicacao), iv);
  decifra.setAuthTag(etiqueta);
  return Buffer.concat([decifra.update(corpo), decifra.final()]);
}
