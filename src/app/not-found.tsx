import Link from "next/link";
import { botaoSecundario } from "@/componentes/estilos";

export default function PaginaNaoEncontrada() {
  return (
    <main className="flex flex-1 flex-col items-start justify-center gap-3 px-4 py-16 sm:mx-auto sm:max-w-md">
      <h1 className="text-2xl font-bold tracking-tight">Página não encontrada</h1>
      <p className="text-apoio">O endereço não existe ou você não tem acesso a ele.</p>
      <Link href="/" className={`mt-2 ${botaoSecundario}`}>
        Ir para Projetos
      </Link>
    </main>
  );
}
