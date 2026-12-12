import type { progressoDoEpico } from "@/casos-de-uso/epicos";

/** O progresso de um Épico em uma linha: barra e texto com a unidade usada na conta. */
export function ProgressoDoEpico({
  progresso,
  rotulo,
}: {
  progresso: ReturnType<typeof progressoDoEpico>;
  rotulo: string;
}) {
  const texto =
    progresso.total === 0
      ? "Sem Itens"
      : `${progresso.percentual}% (${progresso.concluidos} de ${progresso.total} ${progresso.unidade === "pontos" ? "pontos" : progresso.total === 1 ? "Item" : "Itens"})`;
  return (
    <div className="flex items-center gap-3 text-sm">
      <progress value={progresso.percentual} max={100} aria-label={rotulo} className="block h-2 w-32 shrink-0" />
      <span className="text-apoio tabular-nums">{texto}</span>
    </div>
  );
}
