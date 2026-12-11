import { ehDoTime } from "@/casos-de-uso/acesso";
import { Abas } from "@/componentes/abas";
import { carregarProjeto } from "@/servidor/projeto";

export default async function LayoutDoProjeto({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ id: string }>;
}) {
  const { usuario, projeto } = await carregarProjeto((await params).id);

  return (
    <>
      <p className="text-2xl font-semibold">
        {projeto.nome}
        {projeto.arquivado && (
          <span className="ml-3 rounded bg-neutral-200 px-2 py-0.5 align-middle text-sm font-normal">
            Arquivado
          </span>
        )}
      </p>
      {projeto.descricao && <p className="mt-1 text-neutral-600">{projeto.descricao}</p>}
      <Abas
        abas={[
          { titulo: "Chamados", href: `/projetos/${projeto.id}`, raiz: true },
          { titulo: "Progresso", href: `/projetos/${projeto.id}/progresso` },
          // Backlog e Itens são do Time; as páginas recusam quem chegar pelo endereço
          ...(ehDoTime(usuario.papel)
            ? [
                {
                  titulo: "Backlog",
                  href: `/projetos/${projeto.id}/backlog`,
                  tambem: [`/projetos/${projeto.id}/itens`],
                },
                { titulo: "Sprints", href: `/projetos/${projeto.id}/sprints` },
                { titulo: "Quadro", href: `/projetos/${projeto.id}/quadro` },
              ]
            : []),
          { titulo: "Pessoas", href: `/projetos/${projeto.id}/pessoas` },
        ]}
      />
      <div className="mt-6">{children}</div>
    </>
  );
}
