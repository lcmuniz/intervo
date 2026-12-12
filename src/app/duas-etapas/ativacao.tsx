"use client";

import Link from "next/link";
import { useActionState } from "react";
import { botaoDeAcao, campo, rotulo } from "@/componentes/estilos";
import { acaoConfirmarAtivacao } from "./acoes";

/** Pede o primeiro código e, aceito, mostra os códigos de recuperação uma única vez. */
export function Ativacao() {
  const [estado, acao, enviando] = useActionState(acaoConfirmarAtivacao, {});

  if (estado.codigos) {
    return (
      <div role="status">
        <p className="font-medium">Verificação em duas etapas ativa.</p>
        <p className="mt-2 text-sm text-apoio">
          Guarde estes códigos de recuperação em lugar seguro. Cada um entra uma única vez, no lugar do
          código do aplicativo, se você perder o celular. Eles não serão mostrados de novo.
        </p>
        <ol aria-label="Códigos de recuperação" className="mt-3 grid grid-cols-2 gap-1 font-mono text-sm">
          {estado.codigos.map((codigo) => (
            <li key={codigo}>{codigo}</li>
          ))}
        </ol>
        <Link href="/" className={`mt-5 inline-flex ${botaoDeAcao}`}>
          Continuar
        </Link>
      </div>
    );
  }

  return (
    <form action={acao} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <label htmlFor="codigo" className={rotulo}>
          Código do aplicativo
        </label>
        <input
          id="codigo"
          name="codigo"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9 ]{6,7}"
          required
          className={campo}
        />
      </div>
      {estado.erro && (
        <p role="alert" className="rounded-lg bg-erro-fundo px-3 py-2 text-sm text-erro">
          {estado.erro}
        </p>
      )}
      <button type="submit" disabled={enviando} className={botaoDeAcao}>
        {enviando ? "Conferindo…" : "Ativar"}
      </button>
    </form>
  );
}
