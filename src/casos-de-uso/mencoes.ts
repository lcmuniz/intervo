/**
 * Menções "@username" no texto de um comentário. Módulo sem dependências: a tela usa o
 * mesmo padrão para destacar as menções e o servidor para decidir quem notificar.
 */

// o @ não pode vir colado a uma palavra, para que um e-mail como ana@exemplo.com não conte
const PADRAO_DE_MENCAO = /(?<![\w@.])@([a-z0-9._-]{2,50})/gi;

/** Usernames citados, em minúsculas e sem repetição. Ponto ou hífen no fim é pontuação da frase. */
export function extrairMencoes(texto: string) {
  const usernames = new Set<string>();
  for (const [, bruto] of texto.matchAll(PADRAO_DE_MENCAO)) {
    const username = bruto.replace(/[._-]+$/, "").toLowerCase();
    if (username.length >= 2) usernames.add(username);
  }
  return [...usernames];
}

/** Divide o texto em trechos comuns e menções, para a tela destacar as menções. */
export function dividirEmMencoes(texto: string) {
  const trechos: { texto: string; mencao: boolean }[] = [];
  let inicio = 0;
  for (const encontro of texto.matchAll(PADRAO_DE_MENCAO)) {
    const username = encontro[1].replace(/[._-]+$/, "");
    if (username.length < 2) continue;
    const fim = encontro.index + 1 + username.length;
    if (encontro.index > inicio) trechos.push({ texto: texto.slice(inicio, encontro.index), mencao: false });
    trechos.push({ texto: texto.slice(encontro.index, fim), mencao: true });
    inicio = fim;
  }
  if (inicio < texto.length) trechos.push({ texto: texto.slice(inicio), mencao: false });
  return trechos;
}
