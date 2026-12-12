import { listarChamados } from "@/casos-de-uso/chamados";
import { nomeDoStatus } from "@/casos-de-uso/derivacao";
import { nomeDaUrgencia, nomeDoTipo } from "@/componentes/chamados";
import { exportarCsv } from "@/servidor/exportacao";

/** Os Chamados do Projeto em CSV, com os mesmos filtros da lista: status, tipo, busca, parados e fora do prazo. */
export async function GET(requisicao: Request, { params }: { params: Promise<{ id: string }> }) {
  const consulta = new URL(requisicao.url).searchParams;
  const projetoId = (await params).id;
  return exportarCsv("chamados", async (ctx, usuario) => {
    const chamados = await listarChamados(ctx, usuario, projetoId, {
      status: consulta.get("status") ?? undefined,
      tipo: consulta.get("tipo") ?? undefined,
      busca: consulta.get("busca") ?? undefined,
      parados: consulta.get("parados") === "sim",
      foraDoPrazo: consulta.get("fora") === "sim",
    });
    return {
      cabecalho: ["Número", "Título", "Tipo", "Urgência", "Status", "Solicitante", "Aberto em", "Previsão", "Parado há (dias)", "Fora do prazo"],
      linhas: chamados.map((chamado) => [
        chamado.numero,
        chamado.titulo,
        nomeDoTipo[chamado.tipo],
        nomeDaUrgencia[chamado.urgencia],
        nomeDoStatus[chamado.status],
        chamado.solicitante,
        chamado.abertoEm.toISOString().slice(0, 10),
        chamado.previsao,
        chamado.paradoHaDias,
        chamado.prazo === "fora" ? "Sim" : "",
      ]),
    };
  });
}
