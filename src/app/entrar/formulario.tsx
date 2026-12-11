"use client";

import { useActionState } from "react";
import { acaoEntrar } from "./acoes";

const campo =
  "w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-neutral-900 outline-none focus-visible:border-neutral-900 focus-visible:ring-2 focus-visible:ring-neutral-900/20";

export function FormularioDeLogin() {
  const [estado, acao, enviando] = useActionState(acaoEntrar, {
    erro: "",
    email: "",
  });

  return (
    <form action={acao} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <label htmlFor="email" className="text-sm font-medium">
          E-mail
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          // o formulário é limpo após o envio; devolve o e-mail para não redigitar
          defaultValue={estado.email}
          required
          autoFocus
          className={campo}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="senha" className="text-sm font-medium">
          Senha
        </label>
        <input
          id="senha"
          name="senha"
          type="password"
          autoComplete="current-password"
          required
          className={campo}
        />
      </div>
      <p role="alert" className="min-h-5 text-sm text-red-700">
        {estado.erro}
      </p>
      <button
        type="submit"
        disabled={enviando}
        className="rounded-md bg-neutral-900 px-4 py-2 font-medium text-white hover:bg-neutral-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 disabled:opacity-60"
      >
        {enviando ? "Entrando…" : "Entrar"}
      </button>
    </form>
  );
}
