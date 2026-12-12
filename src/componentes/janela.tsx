"use client";

import { createContext, useContext, useId, useRef } from "react";
import { botaoSecundario, tituloDeSecao } from "./estilos";

const FecharJanela = createContext<(() => void) | null>(null);

/** Dentro de uma Janela, devolve a função que a fecha; fora, null. O Formulario a chama quando o envio dá certo. */
export const useFecharJanela = () => useContext(FecharJanela);

/**
 * Botão que abre uma janela sobre a página, para formulários de criação que não
 * precisam ocupar a tela o tempo todo. Usa o <dialog> do navegador: Esc fecha,
 * o foco fica preso dentro dela e volta ao botão ao fechar.
 */
export function Janela({
  abrir,
  titulo,
  classeDoBotao,
  children,
}: {
  /** Texto do botão que abre a janela. */
  abrir: string;
  titulo: string;
  classeDoBotao: string;
  children: React.ReactNode;
}) {
  const janela = useRef<HTMLDialogElement>(null);
  const idDoTitulo = useId();
  const fechar = () => janela.current?.close();

  return (
    <>
      <button type="button" className={classeDoBotao} onClick={() => janela.current?.showModal()}>
        {abrir}
      </button>
      <dialog
        ref={janela}
        aria-labelledby={idDoTitulo}
        // clique no fundo escurecido fecha; clique dentro do conteúdo, não
        onClick={(evento) => {
          if (evento.target === evento.currentTarget) fechar();
        }}
        className="m-auto w-[calc(100%-2rem)] max-w-lg overscroll-contain rounded-xl border border-linha bg-papel p-0 text-tinta shadow-[0_12px_40px_rgb(19_78_74/0.25)] backdrop:bg-tinta/50"
      >
        <div className="p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 id={idDoTitulo} className={tituloDeSecao}>
              {titulo}
            </h2>
            <button type="button" className={botaoSecundario} onClick={fechar}>
              Fechar
            </button>
          </div>
          <FecharJanela value={fechar}>{children}</FecharJanela>
        </div>
      </dialog>
    </>
  );
}
