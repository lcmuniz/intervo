import "server-only";

/** Resposta HTTP de um arquivo enviado por usuário, com as proteções de que ele precisa. */
export function respostaDeAnexo(anexo: {
  nome: string;
  tipo: string;
  tamanho: number;
  ehImagem: boolean;
  dados: Uint8Array;
}) {
  return new Response(Buffer.from(anexo.dados), {
    headers: {
      "Content-Type": anexo.tipo,
      "Content-Length": String(anexo.tamanho),
      // imagens aparecem na página; todo o resto é baixado, nunca aberto no navegador
      "Content-Disposition": `${anexo.ehImagem ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(anexo.nome)}`,
      // o arquivo veio de um usuário: o navegador não deve adivinhar o tipo nem executar nada dele
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "Cache-Control": "private, no-store",
    },
  });
}
