"use client";

import { useState, useTransition } from "react";
import type { EstadoDaAcao } from "@/servidor/acao";

const TIPO = "application/x-intervo-item";

type Acao = (estado: EstadoDaAcao, formulario: FormData) => Promise<EstadoDaAcao>;

/**
 * Coluna do Quadro que aceita cartões soltos sobre ela. Arrastar é um atalho
 * para quem usa mouse: os botões de cada cartão fazem o mesmo com teclado e toque.
 */
export function ColunaDoQuadro({
  status,
  acao,
  rotuladaPor,
  children,
}: {
  status: string;
  acao: Acao;
  rotuladaPor: string;
  children: React.ReactNode;
}) {
  const [sobre, setSobre] = useState(false);
  const [resposta, setResposta] = useState<EstadoDaAcao>({});
  const [movendo, iniciar] = useTransition();

  return (
    <section
      aria-labelledby={rotuladaPor}
      aria-busy={movendo}
      onDragOver={(evento) => {
        if (!evento.dataTransfer.types.includes(TIPO)) return;
        evento.preventDefault();
        evento.dataTransfer.dropEffect = "move";
        setSobre(true);
      }}
      onDragLeave={(evento) => {
        // sair para um filho da própria coluna não conta
        if (!evento.currentTarget.contains(evento.relatedTarget as Node | null)) setSobre(false);
      }}
      onDrop={(evento) => {
        evento.preventDefault();
        setSobre(false);
        const [itemId, origem] = evento.dataTransfer.getData(TIPO).split("|");
        if (!itemId || origem === status) return;
        const dados = new FormData();
        dados.set("itemId", itemId);
        dados.set("status", status);
        iniciar(async () => setResposta(await acao({}, dados)));
      }}
      className={`flex flex-col rounded-xl border p-3 transition-colors duration-150 motion-reduce:transition-none ${
        sobre ? "border-teal-escuro bg-andamento-fundo" : "border-linha bg-suave"
      } ${movendo ? "opacity-70" : ""}`}
    >
      {children}
      {resposta.erro && (
        <p role="alert" className="mt-2 rounded-lg bg-erro-fundo px-3 py-2 text-sm text-erro">
          {resposta.erro}
        </p>
      )}
      {resposta.ok && (
        <p role="status" className="mt-2 rounded-lg bg-aviso-fundo px-3 py-2 text-sm text-aviso">
          {resposta.ok}
        </p>
      )}
    </section>
  );
}

/** Cartão que pode ser arrastado para outra coluna. */
export function CartaoDoQuadro({
  itemId,
  status,
  arrastavel,
  children,
}: {
  itemId: string;
  status: string;
  arrastavel: boolean;
  children: React.ReactNode;
}) {
  const [arrastando, setArrastando] = useState(false);
  return (
    <li
      draggable={arrastavel}
      onDragStart={(evento) => {
        evento.dataTransfer.setData(TIPO, `${itemId}|${status}`);
        evento.dataTransfer.effectAllowed = "move";
        setArrastando(true);
      }}
      onDragEnd={() => setArrastando(false)}
      className={`rounded-lg border border-linha bg-papel p-3 shadow-[0_1px_2px_rgb(19_78_74/0.08)] ${
        arrastavel ? "lg:cursor-grab lg:active:cursor-grabbing" : ""
      } ${arrastando ? "opacity-50" : ""}`}
    >
      {children}
    </li>
  );
}
