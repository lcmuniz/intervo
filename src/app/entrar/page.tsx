import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { usuarioAtual } from "@/servidor/sessao";
import { FormularioDeLogin } from "./formulario";

export const metadata: Metadata = { title: "Entrar" };

export default async function PaginaDeLogin({
  searchParams,
}: {
  searchParams: Promise<{ senha?: string }>;
}) {
  if (await usuarioAtual()) redirect("/");
  const { senha } = await searchParams;

  return (
    <main className="flex flex-1 items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-lg border border-neutral-200 bg-white p-6 shadow-sm">
        <h1 className="mb-6 text-xl font-semibold">Entrar no Intervo</h1>
        {senha === "definida" && (
          <p role="status" className="mb-4 text-sm text-green-800">
            Senha salva. Entre com ela.
          </p>
        )}
        <FormularioDeLogin />
        <p className="mt-4 text-sm">
          <Link href="/esqueci-senha" className="underline">
            Esqueci minha senha
          </Link>
        </p>
      </div>
    </main>
  );
}
