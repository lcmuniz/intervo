"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";
import { Icone } from "./icones";

/** Quem já está escrevendo não perde a barra para o atalho. */
function estaEscrevendo(alvo: EventTarget | null) {
  if (!(alvo instanceof HTMLElement)) return false;
  return alvo.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(alvo.tagName);
}

/**
 * Caixa de busca de Chamados em todos os Projetos, na barra lateral. A tecla "/" põe o
 * foco nela de qualquer tela, menos quando a pessoa está digitando em outro campo.
 */
export function BuscaGlobal() {
  const campo = useRef<HTMLInputElement>(null);
  const termo = useSearchParams().get("q") ?? "";

  useEffect(() => {
    function aoTeclar(evento: KeyboardEvent) {
      if (evento.key !== "/" || evento.ctrlKey || evento.metaKey || evento.altKey) return;
      if (estaEscrevendo(evento.target)) return;
      evento.preventDefault();
      campo.current?.focus();
      // o que vier digitado substitui a busca anterior, em vez de entrar antes dela
      campo.current?.select();
    }
    document.addEventListener("keydown", aoTeclar);
    return () => document.removeEventListener("keydown", aoTeclar);
  }, []);

  return (
    <form action="/busca" role="search" className="relative w-full">
      <label htmlFor="busca-global" className="sr-only">
        Buscar Chamados em todos os Projetos
      </label>
      <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-white/60">
        <Icone nome="busca" className="size-4" />
      </span>
      <input
        ref={campo}
        key={termo}
        id="busca-global"
        name="q"
        type="search"
        defaultValue={termo}
        placeholder="Buscar Chamados  /"
        aria-keyshortcuts="/"
        autoComplete="off"
        className="min-h-11 w-full rounded-lg border border-white/20 bg-white/10 py-2 pr-3 pl-9 text-sm text-white placeholder:text-white/60 focus-visible:border-white focus-visible:outline-white sm:min-h-10"
      />
    </form>
  );
}
