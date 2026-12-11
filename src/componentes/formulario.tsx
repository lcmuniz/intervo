"use client";

import { useActionState } from "react";
import type { EstadoDaAcao } from "@/servidor/acao";
import { botaoPrimario } from "./estilos";

/** Formulário ligado a uma ação de servidor, com mensagem de erro ou de sucesso e botão que desabilita durante o envio. */
export function Formulario({
  acao,
  enviar,
  descricaoDoBotao,
  classeDoBotao = botaoPrimario,
  className = "flex flex-col gap-4",
  children,
}: {
  acao: (estado: EstadoDaAcao, formulario: FormData) => Promise<EstadoDaAcao>;
  enviar: string;
  /** Nome acessível do botão quando o texto sozinho é ambíguo, como "Desativar" em uma lista. */
  descricaoDoBotao?: string;
  classeDoBotao?: string;
  className?: string;
  children?: React.ReactNode;
}) {
  const [estado, acaoDoFormulario, enviando] = useActionState(acao, {});

  return (
    <form action={acaoDoFormulario} className={className}>
      {children}
      {estado.erro && (
        <p role="alert" className="text-sm text-red-700">
          {estado.erro}
        </p>
      )}
      {estado.ok && (
        <p role="status" className="text-sm text-green-800">
          {estado.ok}
        </p>
      )}
      <button
        type="submit"
        disabled={enviando}
        aria-label={descricaoDoBotao}
        className={classeDoBotao}
      >
        {enviar}
      </button>
    </form>
  );
}
