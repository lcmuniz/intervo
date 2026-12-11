import type { Metadata } from "next";
import Link from "next/link";
import { listarChamados } from "@/casos-de-uso/chamados";
import { dataEHora, dia, nomeDaUrgencia, nomeDoStatus, nomeDoTipo } from "@/componentes/chamados";
import { botaoPrimario, botaoSecundario, campo, cartao, rotulo } from "@/componentes/estilos";
import { tipoDeChamado } from "@/db/esquema";
import { contexto } from "@/servidor/contexto";
import { carregarProjeto } from "@/servidor/projeto";

export const metadata: Metadata = { title: "Chamados" };

export default async function PaginaDeChamados({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ status?: string; tipo?: string; busca?: string }>;
}) {
  const { usuario, projeto } = await carregarProjeto((await params).id);
  const consulta = await searchParams;
  // um parâmetro repetido no endereço chega como lista; só texto simples interessa
  const texto = (valor: unknown) => (typeof valor === "string" ? valor : "");
  const filtro = {
    status: texto(consulta.status),
    tipo: texto(consulta.tipo),
    busca: texto(consulta.busca),
  };
  const chamados = await listarChamados(contexto(), usuario, projeto.id, filtro);
  const filtrando = Boolean(filtro.status || filtro.tipo || filtro.busca.trim());
  const base = `/projetos/${projeto.id}`;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-lg font-semibold">Chamados</h1>
        {usuario.papel === "negocio" && (
          <Link href={`${base}/chamados/novo`} className={botaoPrimario}>
            Abrir Chamado
          </Link>
        )}
      </div>

      <form role="search" className="mt-4 flex flex-wrap items-end gap-3">
        <div className="flex min-w-48 flex-1 flex-col gap-1.5">
          <label htmlFor="busca" className={rotulo}>
            Buscar
          </label>
          <input
            id="busca"
            name="busca"
            type="search"
            defaultValue={filtro.busca}
            placeholder="Título ou descrição"
            className={campo}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="status" className={rotulo}>
            Status
          </label>
          <select id="status" name="status" defaultValue={filtro.status} className={campo}>
            <option value="">Todos</option>
            {Object.entries(nomeDoStatus).map(([valor, nome]) => (
              <option key={valor} value={valor}>
                {nome}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="tipo" className={rotulo}>
            Tipo
          </label>
          <select id="tipo" name="tipo" defaultValue={filtro.tipo} className={campo}>
            <option value="">Todos</option>
            {tipoDeChamado.enumValues.map((valor) => (
              <option key={valor} value={valor}>
                {nomeDoTipo[valor]}
              </option>
            ))}
          </select>
        </div>
        <button type="submit" className={`${botaoSecundario} py-2`}>
          Filtrar
        </button>
        {filtrando && (
          <Link href={base} className="py-2 text-sm underline">
            Limpar
          </Link>
        )}
      </form>

      {chamados.length === 0 ? (
        <p className="mt-8 text-neutral-600">
          {filtrando
            ? "Nenhum Chamado corresponde ao filtro."
            : usuario.papel === "negocio"
              ? "Este Projeto ainda não tem Chamados. Abra o primeiro."
              : "Este Projeto ainda não tem Chamados."}
        </p>
      ) : (
        <div className={`mt-6 overflow-x-auto p-0 ${cartao}`}>
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-neutral-200 text-neutral-600">
                <th scope="col" className="px-4 py-2 font-medium">Chamado</th>
                <th scope="col" className="px-4 py-2 font-medium">Tipo</th>
                <th scope="col" className="px-4 py-2 font-medium">Urgência</th>
                <th scope="col" className="px-4 py-2 font-medium">Status</th>
                <th scope="col" className="px-4 py-2 font-medium">Previsão</th>
                <th scope="col" className="px-4 py-2 font-medium">Solicitante</th>
                <th scope="col" className="px-4 py-2 font-medium">Aberto em</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200">
              {chamados.map((chamado) => (
                <tr key={chamado.id}>
                  <th scope="row" className="px-4 py-2 font-normal">
                    <Link href={`${base}/chamados/${chamado.id}`} className="font-medium underline">
                      {chamado.titulo}
                    </Link>
                  </th>
                  <td className="px-4 py-2">{nomeDoTipo[chamado.tipo]}</td>
                  <td className="px-4 py-2">{nomeDaUrgencia[chamado.urgencia]}</td>
                  <td className="px-4 py-2">{nomeDoStatus[chamado.status]}</td>
                  <td className="px-4 py-2 whitespace-nowrap">
                    {chamado.previsao ? dia(chamado.previsao) : "Sem previsão"}
                  </td>
                  <td className="px-4 py-2">{chamado.solicitante}</td>
                  <td className="px-4 py-2 whitespace-nowrap">{dataEHora(chamado.abertoEm)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
