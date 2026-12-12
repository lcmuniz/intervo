"use client"; // limites de erro precisam ser componentes de cliente

import { botaoPrimario, tituloDePagina } from "@/componentes/estilos";

/** Falha inesperada ao montar uma página. Erros de regra de negócio não chegam aqui: aparecem junto do formulário. */
export default function ErroInesperado({ retry }: { error: Error; retry: () => void }) {
  return (
    <div role="alert" className="mx-auto max-w-6xl py-8">
      <h1 className={tituloDePagina}>Não foi possível carregar esta página</h1>
      <p className="mt-2 max-w-prose text-apoio">
        Algo falhou do nosso lado. Nada do que você já salvou foi perdido. Tente de novo; se
        continuar, avise o Administrador.
      </p>
      <button type="button" onClick={() => retry()} className={`mt-6 ${botaoPrimario}`}>
        Tentar de novo
      </button>
    </div>
  );
}
