import { codigoDoItem } from "@/casos-de-uso/integracao-git";
import { descricoesDosItens, listarBacklog } from "@/casos-de-uso/itens";
import { listarSprints } from "@/casos-de-uso/sprints";
import { nomeDoStatusDoItem, nomeDoTipoDeItem } from "@/componentes/itens";
import { exportarCsv } from "@/servidor/exportacao";

/** Itens do Backlog e das Sprints em CSV, só para o Time (os casos de uso recusam o negócio). */
export async function GET(_requisicao: Request, { params }: { params: Promise<{ id: string }> }) {
  const projetoId = (await params).id;
  return exportarCsv("itens", async (ctx, usuario) => {
    const [backlog, sprints] = await Promise.all([
      listarBacklog(ctx, usuario, projetoId),
      listarSprints(ctx, usuario, projetoId),
    ]);
    const linhas = [
      ...sprints.flatMap((sprint) => sprint.itens.map((item) => ({ onde: sprint.nome, item }))),
      ...backlog.map((item) => ({ onde: "Backlog", item })),
    ];
    const descricoes = await descricoesDosItens(
      ctx,
      linhas.map(({ item }) => item.id),
    );
    return {
      cabecalho: ["Item", "Onde", "Título", "Tipo", "Status", "Pontos", "Responsável", "Chamado", "Descrição"],
      linhas: linhas.map(({ onde, item }) => [
        codigoDoItem(item.numero),
        onde,
        item.titulo,
        nomeDoTipoDeItem[item.tipo],
        nomeDoStatusDoItem[item.status],
        item.pontos,
        item.responsavel,
        item.chamado && `#${item.chamado.numero} ${item.chamado.titulo}`,
        descricoes.get(item.id),
      ]),
    };
  });
}
