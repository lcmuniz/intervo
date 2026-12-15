"use client";

import { useState } from "react";
import { Icone } from "./icones";

/** Um valor para levar a outro lugar, com o botão que o copia para a área de transferência. */
export function CopiarTexto({ texto }: { texto: string }) {
  const [resultado, setResultado] = useState<"copiado" | "falhou" | null>(null);

  async function copiar() {
    try {
      await navigator.clipboard.writeText(texto);
      setResultado("copiado");
    } catch {
      // o navegador nega sem HTTPS ou sem permissão: o texto continua na tela para copiar à mão
      setResultado("falhou");
    }
  }

  return (
    <div className="mt-1 flex flex-wrap items-center gap-x-2">
      <code className="min-w-0 break-all select-all">{texto}</code>
      <button
        type="button"
        onClick={copiar}
        aria-label="Copiar"
        title="Copiar"
        className="inline-flex size-11 shrink-0 items-center justify-center rounded-lg transition-colors duration-150 hover:bg-papel motion-reduce:transition-none sm:size-9"
      >
        <Icone nome={resultado === "copiado" ? "feito" : "copiar"} />
      </button>
      {resultado === "copiado" && <span>Copiado</span>}
      {resultado === "falhou" && <span>Não deu para copiar. Selecione o texto e copie.</span>}
    </div>
  );
}
