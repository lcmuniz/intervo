import type { Metadata } from "next";
import Link from "next/link";
import { listarChamadosAguardandoTriagem } from "@/casos-de-uso/triagem";
import { dataEHora, nomeDaUrgencia, nomeDoTipo } from "@/componentes/chamados";
import { cartao } from "@/componentes/estilos";
import { contexto } from "@/servidor/contexto";
import { ou404 } from "@/servidor/projeto";
import { exigirUsuario } from "@/servidor/sessao";

export const metadata: Metadata = { title: "Triagem" };

export default async function PaginaDeTriagem() {
  const ator = await exigirUsuario();
  const aguardando = await ou404(listarChamadosAguardandoTriagem(contexto(), ator));

  return (
    <>
      <h1 className="text-2xl font-semibold">Triagem</h1>
      <p className="mt-1 text-neutral-600">
        Chamados Abertos de todos os Projetos, do que espera há mais tempo ao mais recente.
      </p>

      {aguardando.length === 0 ? (
        <p className="mt-8 text-neutral-600">Nenhum Chamado aguardando Triagem.</p>
      ) : (
        <div className={`mt-6 overflow-x-auto p-0 ${cartao}`}>
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-neutral-200 text-neutral-600">
                <th scope="col" className="px-4 py-2 font-medium">Chamado</th>
                <th scope="col" className="px-4 py-2 font-medium">Projeto</th>
                <th scope="col" className="px-4 py-2 font-medium">Tipo</th>
                <th scope="col" className="px-4 py-2 font-medium">Urgência</th>
                <th scope="col" className="px-4 py-2 font-medium">Solicitante</th>
                <th scope="col" className="px-4 py-2 font-medium">Aberto em</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200">
              {aguardando.map((chamado) => (
                <tr key={chamado.id}>
                  <th scope="row" className="px-4 py-2 font-normal">
                    <Link
                      href={`/projetos/${chamado.projetoId}/chamados/${chamado.id}`}
                      className="font-medium underline"
                    >
                      {chamado.titulo}
                    </Link>
                  </th>
                  <td className="px-4 py-2">{chamado.projeto}</td>
                  <td className="px-4 py-2">{nomeDoTipo[chamado.tipo]}</td>
                  <td className="px-4 py-2">{nomeDaUrgencia[chamado.urgencia]}</td>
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
