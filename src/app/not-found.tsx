import Link from "next/link";

export default function PaginaNaoEncontrada() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-3 p-4 text-center">
      <h1 className="text-2xl font-semibold">Página não encontrada</h1>
      <p className="text-neutral-600">
        O endereço não existe ou você não tem acesso a ele.
      </p>
      <Link href="/" className="underline">
        Ir para Projetos
      </Link>
    </main>
  );
}
