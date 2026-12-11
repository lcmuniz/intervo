import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { usuarioAtual } from "@/servidor/sessao";
import { FormularioDeLogin } from "./formulario";

export const metadata: Metadata = { title: "Entrar" };

export default async function PaginaDeLogin() {
  if (await usuarioAtual()) redirect("/");

  return (
    <main className="flex flex-1 items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-lg border border-neutral-200 bg-white p-6 shadow-sm">
        <h1 className="mb-6 text-xl font-semibold">Entrar no Intervo</h1>
        <FormularioDeLogin />
      </div>
    </main>
  );
}
