"use client";

import { useActionState } from "react";
import { botaoDeAcao, campo, rotulo } from "@/componentes/estilos";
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
          E-mail ou username
        </label>
        <input
          id="email"
          name="email"
          type="text"
          autoComplete="username"
          spellCheck={false}
          placeholder="nome@exemplo.com ou username"
          // o formulário é limpo após o envio; devolve o identificador para não redigitar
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
      {estado.erro && (
        <p role="alert" className="rounded-lg bg-erro-fundo px-3 py-2 text-sm text-erro">
          {estado.erro}
        </p>
      )}
      <button type="submit" disabled={enviando} className={botaoDeAcao}>
        {enviando ? "Entrando…" : "Entrar"}
      </button>
    </form>
  );
}
