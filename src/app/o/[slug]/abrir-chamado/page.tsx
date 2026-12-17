import type { Metadata } from "next";
import { FormularioDeChamadoExterno } from "../../../abrir-chamado/formulario";

export const metadata: Metadata = { title: "Abrir Chamado" };

// a lista de Projetos muda: nada de página gerada no build
export const dynamic = "force-dynamic";

export default async function PaginaAbrirChamadoDaOrganizacao({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ p?: string | string[] }>;
}) {
  return <FormularioDeChamadoExterno slug={(await params).slug} p={(await searchParams).p} />;
}
