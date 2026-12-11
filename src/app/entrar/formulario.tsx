"use client";

import { useActionState } from "react";
import { botaoPrimario, campo, rotulo } from "@/componentes/estilos";
import { acaoEntrar } from "./acoes";

export function FormularioDeLogin() {
  const [estado, acao, enviando] = useActionState(acaoEntrar, {
    erro: "",
    email: "",
  });

  return (
    <form action={acao} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <label htmlFor="email" className={rotulo}>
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
        <label htmlFor="senha" className={rotulo}>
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
        className={botaoPrimario}
      >
        {enviando ? "Entrando…" : "Entrar"}
      </button>
    </form>
  );
}
