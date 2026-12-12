/**
 * CSV para abrir certo no Excel em português: UTF-8 com BOM, separador ";" e quebra de linha CRLF.
 * Texto que começa com =, +, -, @, tabulação ou retorno ganha um apóstrofo na frente, para a
 * planilha não executar como fórmula o que alguém escreveu num título.
 */
export function gerarCsv(cabecalho: string[], linhas: (string | number | null | undefined)[][]) {
  const celula = (valor: string | number | null | undefined) => {
    if (valor === null || valor === undefined) return "";
    if (typeof valor === "number") return String(valor);
    const seguro = /^[=+\-@\t\r]/.test(valor) ? `'${valor}` : valor;
    return /[;"\r\n]/.test(seguro) ? `"${seguro.replace(/"/g, '""')}"` : seguro;
  };
  const conteudo = [cabecalho, ...linhas].map((linha) => linha.map(celula).join(";")).join("\r\n");
  return `﻿${conteudo}\r\n`;
}

/** Resposta de download do CSV, sem cache: os dados mudam e são de quem pediu. */
export function respostaCsv(nomeDoArquivo: string, conteudo: string) {
  return new Response(conteudo, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${nomeDoArquivo}"`,
      "Cache-Control": "private, no-store",
    },
  });
}

/**
 * Lê um CSV no formato de `gerarCsv`: UTF-8 com ou sem BOM, separador ";", aspas duplas para
 * células com ";", aspas ou quebra de linha, e CRLF ou LF. O apóstrofo que `gerarCsv` põe na
 * frente de fórmulas sai, para que um arquivo exportado volte igual. Linhas vazias são ignoradas.
 */
export function lerCsv(conteudo: string): string[][] {
  const texto = conteudo.replace(/^﻿/, "");
  const linhas: string[][] = [];
  let linha: string[] = [];
  let celula = "";
  let entreAspas = false;
  const fecharCelula = () => {
    linha.push(/^'[=+\-@\t\r]/.test(celula) ? celula.slice(1) : celula);
    celula = "";
  };
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (entreAspas) {
      if (c === '"' && texto[i + 1] === '"') {
        celula += '"';
        i++;
      } else if (c === '"') entreAspas = false;
      else celula += c;
    } else if (c === '"') entreAspas = true;
    else if (c === ";") fecharCelula();
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && texto[i + 1] === "\n") i++;
      fecharCelula();
      if (linha.some((valor) => valor !== "")) linhas.push(linha);
      linha = [];
    } else celula += c;
  }
  fecharCelula();
  if (linha.some((valor) => valor !== "")) linhas.push(linha);
  return linhas;
}
