import "server-only";

/** Assina carimbos e cifra segredos guardados no banco. Em produção é obrigatória. */
export function segredoDaAplicacao() {
  const valor = process.env.SEGREDO_DA_APLICACAO;
  if (valor) return valor;
  if (process.env.NODE_ENV === "production") {
    throw new Error("SEGREDO_DA_APLICACAO não definida. Em produção ela é obrigatória.");
  }
  return "segredo-de-desenvolvimento";
}
