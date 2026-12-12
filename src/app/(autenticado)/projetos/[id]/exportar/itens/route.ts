import { AcessoNegado } from "@/casos-de-uso/contexto";
import { listarBacklog } from "@/casos-de-uso/itens";
import { listarSprints } from "@/casos-de-uso/sprints";
import { nomeDoStatusDoItem, nomeDoTipoDeItem } from "@/componentes/itens";
import { contexto } from "@/servidor/contexto";
import { gerarCsv, respostaCsv } from "@/servidor/csv";
import { usuarioAtual } from "@/servidor/sessao";

const naoEncontrado = () => new Response("Não encontrado.", { status: 404 });

/** Itens do Backlog e das Sprints em CSV, só para o Time (os casos de uso recusam o negócio). */
export async function GET(_requisicao: Request, { params }: { params: Promise<{ id: string }> }) {
  const usuario = await usuarioAtual();
  if (!usuario) return naoEncontrado();
  const projetoId = (await params).id;
  const ctx = contexto();

  let backlog, sprints;
  try {
    [backlog, sprints] = await Promise.all([
      listarBacklog(ctx, usuario, projetoId),
      listarSprints(ctx, usuario, projetoId),
    ]);
  } catch (erro) {
    if (erro instanceof AcessoNegado) return naoEncontrado();
    throw erro;
  }

  const linhas = [
    ...sprints.flatMap((sprint) => sprint.itens.map((item) => ({ onde: sprint.nome, item }))),
    ...backlog.map((item) => ({ onde: "Backlog", item })),
  ];
  const csv = gerarCsv(
    ["Onde", "Título", "Tipo", "Status", "Pontos", "Responsável", "Chamado"],
    linhas.map(({ onde, item }) => [
      onde,
      item.titulo,
      nomeDoTipoDeItem[item.tipo],
      nomeDoStatusDoItem[item.status],
      item.pontos,
      item.responsavel,
      item.chamado && `#${item.chamado.numero} ${item.chamado.titulo}`,
    ]),
  );
  return respostaCsv(`itens-${ctx.agora().toISOString().slice(0, 10)}.csv`, csv);
}
