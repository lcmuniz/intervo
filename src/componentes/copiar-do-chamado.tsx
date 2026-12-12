"use client";

import type { TipoDeItem } from "@/db/esquema";
import { botaoSecundario } from "./estilos";

/** Preenche título, descrição e tipo do Item com os do Chamado de origem. O que já foi digitado é trocado. */
export function CopiarDoChamado({
  titulo,
  descricao,
  tipo,
}: {
  titulo: string;
  descricao: string;
  tipo: TipoDeItem;
}) {
  return (
    <button
      type="button"
      className={`${botaoSecundario} self-start`}
      onClick={(evento) => {
        const formulario = evento.currentTarget.closest("form");
        if (!formulario) return;
        const preencher = (nome: string, valor: string) => {
          const campo = formulario.elements.namedItem(nome);
          if (campo instanceof HTMLInputElement || campo instanceof HTMLTextAreaElement) campo.value = valor;
        };
        preencher("titulo", titulo);
        preencher("descricao", descricao);
        const opcao = formulario.querySelector<HTMLInputElement>(`input[name="tipo"][value="${tipo}"]`);
        if (opcao) opcao.checked = true;
      }}
    >
      Copiar título, descrição e tipo do Chamado
    </button>
  );
}
