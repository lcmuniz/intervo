"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useId, useRef, useState } from "react";
import { topicoDaTela } from "@/ajuda/da-tela";
import type { Papel } from "@/db/esquema";
import { botaoSecundario } from "./estilos";
import { Icone } from "./icones";

// o conteúdo só é baixado por quem abre a ajuda
const ConteudoDaAjuda = dynamic(() => import("./conteudo-da-ajuda").then((m) => m.ConteudoDaAjuda), {
  loading: () => <p className="text-apoio">Carregando…</p>,
});

/**
 * Botão que abre, sobre a página, a ajuda da tela atual para o papel da pessoa.
 * Nada do que ela já preencheu se perde. Some nas telas sem tópico.
 */
export function AjudaDaTela({ papel, className }: { papel: Papel; className: string }) {
  const topico = topicoDaTela(usePathname());
  const janela = useRef<HTMLDialogElement>(null);
  const idDoTitulo = useId();
  const [aberta, setAberta] = useState(false);
  if (!topico) return null;
  const fechar = () => janela.current?.close();

  return (
    <>
      <button
        type="button"
        className={className}
        onClick={() => {
          setAberta(true);
          janela.current?.showModal();
        }}
      >
        <Icone nome="ajuda" />
        Ajuda desta tela
      </button>
      <dialog
        ref={janela}
        aria-labelledby={idDoTitulo}
        onClose={() => setAberta(false)}
        // clique no fundo escurecido fecha; clique dentro do conteúdo, não
        onClick={(evento) => {
          if (evento.target === evento.currentTarget) fechar();
        }}
        className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-3xl overflow-y-auto overscroll-contain rounded-xl border border-linha bg-papel p-0 text-left text-base font-normal tracking-normal text-tinta shadow-[0_12px_40px_rgb(19_78_74/0.25)] backdrop:bg-tinta/50"
      >
        <div className="sticky top-0 flex items-center justify-between gap-3 border-b border-linha bg-papel px-5 py-3">
          <h2 id={idDoTitulo} className="text-sm font-medium text-apoio">
            Ajuda desta tela
          </h2>
          <button type="button" className={botaoSecundario} onClick={fechar}>
            Fechar
          </button>
        </div>
        <div className="p-5">{aberta && <ConteudoDaAjuda id={topico} papel={papel} aoSair={fechar} />}</div>
      </dialog>
    </>
  );
}
