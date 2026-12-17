import type { Metadata } from "next";
import { FormularioDeChamadoExterno } from "./formulario";

export const metadata: Metadata = { title: "Abrir Chamado" };

// a lista de Projetos muda: nada de página gerada no build
export const dynamic = "force-dynamic";

/** Endereço antigo, sem Organização: só existe enquanto a instalação tem uma Organização. */
export default async function PaginaAbrirChamadoExterno({
  searchParams,
}: {
  searchParams: Promise<{ p?: string | string[] }>;
}) {
  return <FormularioDeChamadoExterno p={(await searchParams).p} />;
}
