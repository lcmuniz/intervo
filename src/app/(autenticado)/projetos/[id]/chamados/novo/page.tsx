import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CampoDeAnexos } from "@/componentes/anexos";
import { CamposDoChamado } from "@/componentes/campos-do-chamado";
import { cartao } from "@/componentes/estilos";
import { Formulario } from "@/componentes/formulario";
import { contexto } from "@/servidor/contexto";
import { carregarProjeto } from "@/servidor/projeto";
import { acaoAbrirChamado } from "../acoes";

export const metadata: Metadata = { title: "Abrir Chamado" };

export default async function PaginaAbrirChamado({ params }: { params: Promise<{ id: string }> }) {
  const { usuario, projeto } = await carregarProjeto((await params).id);
  // conveniência de interface: quem garante a regra é o caso de uso
  if (usuario.papel !== "negocio") notFound();

  return (
    <div className={`max-w-2xl ${cartao}`}>
      <h1 className="mb-4 text-lg font-semibold">Abrir Chamado</h1>
      <Formulario acao={acaoAbrirChamado} enviar="Abrir Chamado">
        <input type="hidden" name="projetoId" value={projeto.id} />
        <CamposDoChamado comTipo />
        <CampoDeAnexos limites={contexto().limitesDeAnexo} />
      </Formulario>
    </div>
  );
}
