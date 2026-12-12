import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ehGestor } from "@/casos-de-uso/acesso";
import { cartao } from "@/componentes/estilos";
import { CabecalhoDePagina } from "@/componentes/pagina";
import { carregarProjeto } from "@/servidor/projeto";
import { Importacao } from "./importacao";

export const metadata: Metadata = { title: "Importar CSV" };

export default async function PaginaDeImportacao({ params }: { params: Promise<{ id: string }> }) {
  const { usuario, projeto } = await carregarProjeto((await params).id);
  if (!ehGestor(usuario.papel) || projeto.arquivado) notFound();

  return (
    <div className="mx-auto max-w-3xl">
      <CabecalhoDePagina
        titulo="Importar CSV"
        descricao="Chamados ou Itens no formato da exportação (UTF-8, separado por ponto e vírgula). Chamados entram como Aberto, com o Solicitante achado pelo e-mail; Itens entram no Backlog. Status, datas e números do arquivo são ignorados."
      />
      <div className={`mt-6 ${cartao}`}>
        <Importacao projetoId={projeto.id} />
      </div>
    </div>
  );
}
