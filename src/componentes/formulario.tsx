"use client";

import { startTransition, useActionState, useEffect, useRef } from "react";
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
  const formulario = useRef<HTMLFormElement>(null);

  // Só limpa os campos quando deu certo: em caso de erro, o que a pessoa escreveu fica.
  useEffect(() => {
    if (estado.ok) formulario.current?.reset();
  }, [estado]);

  return (
    <form
      ref={formulario}
      action={acaoDoFormulario}
      // Enviar por aqui, e não pela `action`, evita que o React limpe o formulário a cada envio.
      onSubmit={(evento) => {
        evento.preventDefault();
        const dados = new FormData(evento.currentTarget);
        startTransition(() => acaoDoFormulario(dados));
      }}
      className={className}
    >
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
