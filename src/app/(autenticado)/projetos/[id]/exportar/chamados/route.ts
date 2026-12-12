import { listarChamados } from "@/casos-de-uso/chamados";
import { AcessoNegado } from "@/casos-de-uso/contexto";
import { nomeDoStatus } from "@/casos-de-uso/derivacao";
import { nomeDaUrgencia, nomeDoTipo } from "@/componentes/chamados";
import { contexto } from "@/servidor/contexto";
import { gerarCsv, respostaCsv } from "@/servidor/csv";
import { usuarioAtual } from "@/servidor/sessao";

const naoEncontrado = () => new Response("Não encontrado.", { status: 404 });

/** Os Chamados do Projeto em CSV, com os mesmos filtros da lista: status, tipo, busca e parados. */
export async function GET(requisicao: Request, { params }: { params: Promise<{ id: string }> }) {
  const usuario = await usuarioAtual();
  if (!usuario) return naoEncontrado();
  const consulta = new URL(requisicao.url).searchParams;
  const ctx = contexto();

  let chamados;
  try {
    chamados = await listarChamados(ctx, usuario, (await params).id, {
      status: consulta.get("status") ?? undefined,
      tipo: consulta.get("tipo") ?? undefined,
      busca: consulta.get("busca") ?? undefined,
      parados: consulta.get("parados") === "sim",
    });
  } catch (erro) {
    if (erro instanceof AcessoNegado) return naoEncontrado();
    throw erro;
  }

  const csv = gerarCsv(
    ["Número", "Título", "Tipo", "Urgência", "Status", "Solicitante", "Aberto em", "Previsão", "Parado há (dias)"],
    chamados.map((chamado) => [
      chamado.numero,
      chamado.titulo,
      nomeDoTipo[chamado.tipo],
      nomeDaUrgencia[chamado.urgencia],
      nomeDoStatus[chamado.status],
      chamado.solicitante,
      chamado.abertoEm.toISOString().slice(0, 10),
      chamado.previsao,
      chamado.paradoHaDias,
    ]),
  );
  return respostaCsv(`chamados-${ctx.agora().toISOString().slice(0, 10)}.csv`, csv);
}
