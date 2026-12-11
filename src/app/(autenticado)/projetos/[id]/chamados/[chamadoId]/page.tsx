import type { Metadata } from "next";
import Link from "next/link";
import { dataEHora, nomeDaUrgencia, nomeDoStatus, nomeDoTipo } from "@/componentes/chamados";
import { botaoSecundario, cartao } from "@/componentes/estilos";
import { carregarChamado, type ParametrosDoChamado } from "./carregar";

export const metadata: Metadata = { title: "Chamado" };

export default async function PaginaDoChamado(props: ParametrosDoChamado) {
  const { projeto, chamado } = await carregarChamado(props);
  const base = `/projetos/${projeto.id}`;

  return (
    <article className={cartao}>
      <p className="text-sm">
        <Link href={base} className="underline">
          Chamados
        </Link>
      </p>
      <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
        <h1 className="text-xl font-semibold">{chamado.titulo}</h1>
        {chamado.podeEditar && (
          <Link href={`${base}/chamados/${chamado.id}/editar`} className={botaoSecundario}>
            Editar
          </Link>
        )}
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 text-sm sm:grid-cols-5">
        {[
          ["Status", nomeDoStatus[chamado.status]],
          ["Tipo", nomeDoTipo[chamado.tipo]],
          ["Urgência", nomeDaUrgencia[chamado.urgencia]],
          ["Solicitante", chamado.solicitante.nome],
          ["Aberto em", dataEHora(chamado.abertoEm)],
        ].map(([termo, valor]) => (
          <div key={termo}>
            <dt className="text-neutral-600">{termo}</dt>
            <dd className="font-medium">{valor}</dd>
          </div>
        ))}
      </dl>

      <h2 className="mt-6 text-sm font-medium text-neutral-600">Descrição</h2>
      <p className="mt-1 whitespace-pre-wrap">{chamado.descricao}</p>
    </article>
  );
}
