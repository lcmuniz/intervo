import { acaoSair } from "@/app/entrar/acoes";
import type { Papel } from "@/db/esquema";
import { exigirUsuario } from "@/servidor/sessao";

const nomeDoPapel: Record<Papel, string> = {
  administrador: "Administrador",
  desenvolvedor: "Desenvolvedor",
  negocio: "Usuário de negócio",
};

export default async function LayoutAutenticado({
  children,
}: {
  children: React.ReactNode;
}) {
  const usuario = await exigirUsuario();

  return (
    <>
      <header className="border-b border-neutral-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3">
          <span className="font-semibold">Intervo</span>
          <div className="flex items-center gap-4 text-sm">
            <span>
              {usuario.nome}{" "}
              <span className="text-neutral-500">
                ({nomeDoPapel[usuario.papel]})
              </span>
            </span>
            <form action={acaoSair}>
              <button
                type="submit"
                className="rounded-md border border-neutral-300 px-3 py-1.5 hover:bg-neutral-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900"
              >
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
