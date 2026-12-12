"use client";

import { useRef } from "react";
import { botaoSecundario, link } from "./estilos";

/**
 * Miniatura de imagem anexada que, ao clicar, abre a imagem inteira numa janela sobre a página.
 * O link continua valendo para Ctrl/Cmd+clique ou "abrir em nova aba".
 */
export function ImagemAmpliavel({ endereco, nome }: { endereco: string; nome: string }) {
  const janela = useRef<HTMLDialogElement>(null);
  const fechar = () => janela.current?.close();

  return (
    <>
      <a
        href={endereco}
        target="_blank"
        className={`block ${link}`}
        onClick={(evento) => {
          if (evento.ctrlKey || evento.metaKey || evento.shiftKey || evento.button !== 0) return;
          evento.preventDefault();
          janela.current?.showModal();
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- o arquivo é servido pela rota que confere o acesso, não pelo otimizador de imagens */}
        <img
          src={endereco}
          alt=""
          // reserva o espaço da miniatura antes de a imagem chegar
          width={192}
          height={96}
          loading="lazy"
          className="mb-1 h-24 w-auto max-w-48 rounded-lg border border-linha object-cover"
        />
        {nome}
      </a>
      <dialog
        ref={janela}
        aria-label={nome}
        // clique no fundo escurecido fecha; clique na imagem, não
        onClick={(evento) => {
          if (evento.target === evento.currentTarget) fechar();
        }}
        className="m-auto max-h-[calc(100dvh-2rem)] max-w-[calc(100vw-2rem)] overscroll-contain rounded-xl border border-linha bg-papel p-0 text-tinta shadow-[0_12px_40px_rgb(19_78_74/0.25)] backdrop:bg-tinta/70"
      >
        <div className="flex items-center justify-between gap-3 border-b border-linha px-4 py-2">
          <span className="truncate text-sm font-medium">{nome}</span>
          <button type="button" className={botaoSecundario} onClick={fechar}>
            Fechar
          </button>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element -- mesma rota da miniatura */}
        <img src={endereco} alt={nome} className="block max-h-[calc(100dvh-6rem)] w-auto max-w-full object-contain" />
      </dialog>
    </>
  );
}
