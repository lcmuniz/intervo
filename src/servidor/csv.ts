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
