import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CamposDoChamado } from "@/componentes/campos-do-chamado";
import { cartao, link, tituloDePagina } from "@/componentes/estilos";
import { Formulario } from "@/componentes/formulario";
import { acaoEditarChamado } from "../../acoes";
import { carregarChamado, type ParametrosDoChamado } from "../carregar";

export const metadata: Metadata = { title: "Editar Chamado" };

export default async function PaginaEditarChamado(props: ParametrosDoChamado) {
  const { projeto, chamado } = await carregarChamado(props);
  if (!chamado.podeEditar) notFound();

  return (
    <div className={`max-w-2xl ${cartao}`}>
      <h1 className={`mb-5 ${tituloDePagina}`}>Editar Chamado</h1>
      <Formulario acao={acaoEditarChamado} enviar="Salvar">
        <input type="hidden" name="projetoId" value={projeto.id} />
        <input type="hidden" name="chamadoId" value={chamado.id} />
        <CamposDoChamado inicial={chamado} />
      </Formulario>
      <p className="mt-4 text-sm">
        <Link href={`/projetos/${projeto.id}/chamados/${chamado.id}`} className={link}>
          Cancelar
        </Link>
      </p>
    </div>
  );
}
