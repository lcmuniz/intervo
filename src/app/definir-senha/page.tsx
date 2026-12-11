import type { Metadata } from "next";
import { Campo } from "@/componentes/campo";
import { cartao } from "@/componentes/estilos";
import { Formulario } from "@/componentes/formulario";
import { acaoDefinirSenha } from "./acoes";

// o token está no endereço: não deve vazar para outros sites pelo cabeçalho Referer
export const metadata: Metadata = { title: "Definir senha", referrer: "no-referrer" };

export default async function PaginaDefinirSenha({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token = "" } = await searchParams;

  return (
    <main className="flex flex-1 items-center justify-center p-4">
      <div className={`w-full max-w-sm ${cartao}`}>
        <h1 className="mb-6 text-xl font-semibold">Definir senha</h1>
        <Formulario acao={acaoDefinirSenha} enviar="Salvar senha">
          <input type="hidden" name="token" value={token} />
          <Campo
            nome="senha"
            titulo="Nova senha"
            type="password"
            autoComplete="new-password"
            minLength={10}
            required
            aria-describedby="dica-da-senha"
          />
          <p id="dica-da-senha" className="-mt-2 text-sm text-neutral-600">
            Pelo menos 10 caracteres.
          </p>
          <Campo
            nome="confirmacao"
            titulo="Repita a senha"
            type="password"
            autoComplete="new-password"
            required
          />
        </Formulario>
      </div>
    </main>
  );
}
