import Link from "next/link";
import { acaoSair } from "@/app/entrar/acoes";
import { botaoSecundario } from "@/componentes/estilos";
import { nomeDoPapel } from "@/componentes/papeis";
import { exigirUsuario } from "@/servidor/sessao";

export default async function LayoutAutenticado({
  children,
}: {
  children: React.ReactNode;
}) {
  const usuario = await exigirUsuario();

  return (
    <>
      <header className="border-b border-neutral-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-3">
          <nav aria-label="Principal" className="flex items-center gap-5">
            <span className="font-semibold">Intervo</span>
            <Link href="/" className="text-sm hover:underline">
              Projetos
            </Link>
            {usuario.papel === "administrador" && (
              <>
                <Link href="/triagem" className="text-sm hover:underline">
                  Triagem
                </Link>
                <Link href="/usuarios" className="text-sm hover:underline">
                  Usuários
                </Link>
              </>
            )}
          </nav>
          <div className="flex items-center gap-4 text-sm">
            <span>
              {usuario.nome}{" "}
              <span className="text-neutral-500">
                ({nomeDoPapel[usuario.papel]})
              </span>
            </span>
            <form action={acaoSair}>
              <button type="submit" className={botaoSecundario}>
                Sair
              </button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">{children}</main>
    </>
  );
}
