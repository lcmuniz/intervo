import type { Metadata } from "next";
import Link from "next/link";
import { Campo } from "@/componentes/campo";
import { cartao } from "@/componentes/estilos";
import { Formulario } from "@/componentes/formulario";
import { acaoPedirRedefinicao } from "./acoes";

export const metadata: Metadata = { title: "Esqueci minha senha" };

export default function PaginaEsqueciSenha() {
  return (
    <main className="flex flex-1 items-center justify-center p-4">
      <div className={`w-full max-w-sm ${cartao}`}>
        <h1 className="mb-2 text-xl font-semibold">Esqueci minha senha</h1>
        <p className="mb-6 text-sm text-neutral-600">
          Informe seu e-mail e enviaremos um link para escolher uma nova senha.
        </p>
        <Formulario acao={acaoPedirRedefinicao} enviar="Enviar link">
          <Campo nome="email" titulo="E-mail" type="email" autoComplete="username" required />
        </Formulario>
        <p className="mt-4 text-sm">
          <Link href="/entrar" className="underline">
            Voltar para o login
          </Link>
        </p>
      </div>
    </main>
  );
}
