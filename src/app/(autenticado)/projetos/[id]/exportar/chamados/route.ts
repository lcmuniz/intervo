import { ehDoTime } from "@/casos-de-uso/acesso";
import { complementoDaExportacao, listarChamados } from "@/casos-de-uso/chamados";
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
      prazo: consulta.get("prazo") ?? undefined,
    });
    const complemento = await complementoDaExportacao(
      ctx,
      chamados.map((chamado) => chamado.id),
    );
    // o e-mail do Solicitante, que a importação usa, só sai para o Time
    const comEmail = ehDoTime(usuario.papel);
    return {
      cabecalho: [
        "Número", "Título", "Tipo", "Urgência", "Status", "Solicitante", "Aberto em", "Previsão", "Parado há (dias)", "Fora do prazo", "Descrição",
        ...(comEmail ? ["E-mail do Solicitante"] : []),
      ],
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
        complemento.get(chamado.id)!.descricao,
        ...(comEmail ? [complemento.get(chamado.id)!.email] : []),
      ]),
    };
  });
}
