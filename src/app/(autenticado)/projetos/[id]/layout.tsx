import { Abas } from "@/componentes/abas";
import { carregarProjeto } from "@/servidor/projeto";

export default async function LayoutDoProjeto({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ id: string }>;
}) {
  const { projeto } = await carregarProjeto((await params).id);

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
          { titulo: "Pessoas", href: `/projetos/${projeto.id}/pessoas` },
        ]}
      />
      <div className="mt-6">{children}</div>
    </>
  );
}
