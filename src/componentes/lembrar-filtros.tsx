"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";

/**
 * Guarda os filtros da página (a consulta do endereço) na aba do navegador e os devolve
 * quando a pessoa volta à página sem filtros, vinda de outra. Limpar os filtros ali mesmo
 * fica valendo: só a chegada à página restaura.
 */
export function LembrarFiltros() {
  const caminho = usePathname();
  const consulta = useSearchParams().toString();
  const roteador = useRouter();
  const chegou = useRef(false);

  useEffect(() => {
    const chave = `filtros:${caminho}`;
    if (!chegou.current) {
      chegou.current = true;
      const guardada = sessionStorage.getItem(chave);
      if (!consulta && guardada) {
        roteador.replace(`${caminho}?${guardada}`, { scroll: false });
        return;
      }
    }
    sessionStorage.setItem(chave, consulta);
  }, [caminho, consulta, roteador]);

  return null;
}
