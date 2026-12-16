import { ehDoTime } from "@/casos-de-uso/acesso";
import { Abas, ProvedorDeAbas } from "@/componentes/abas";
import { Selo } from "@/componentes/status";
import { carregarProjeto } from "@/servidor/projeto";

export default async function LayoutDoProjeto({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ id: string }>;
}) {
  const { usuario, projeto } = await carregarProjeto((await params).id);
  const base = `/projetos/${projeto.id}`;

  return (
    <ProvedorDeAbas>
      <div className="mx-auto max-w-6xl">
        <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1">
          <p className="text-xl font-bold tracking-tight">{projeto.nome}</p>
          {projeto.arquivado && <Selo>Arquivado</Selo>}
          {projeto.descricao && <p className="text-sm text-apoio">{projeto.descricao}</p>}
        </div>
        <Abas
          abas={[
            { titulo: "Chamados", icone: "chamados" as const, href: base, raiz: true },
            { titulo: "Progresso", icone: "progresso" as const, href: `${base}/progresso` },
            // Backlog, Sprints e Quadro são do Time; as páginas recusam quem chegar pelo endereço
            ...(ehDoTime(usuario.papel)
              ? [
                  { titulo: "Backlog", icone: "backlog" as const, href: `${base}/backlog`, tambem: [`${base}/itens`] },
                  { titulo: "Épicos", icone: "epicos" as const, href: `${base}/epicos` },
                  { titulo: "Sprints", icone: "sprints" as const, href: `${base}/sprints` },
                  { titulo: "Quadro", icone: "quadro" as const, href: `${base}/quadro` },
                  { titulo: "Métricas", icone: "metricas" as const, href: `${base}/metricas` },
                  { titulo: "Configurações", icone: "configuracoes" as const, href: `${base}/configuracoes` },
                ]
              : []),
            { titulo: "Arquivos", icone: "arquivos" as const, href: `${base}/arquivos` },
            { titulo: "Pessoas", icone: "pessoas" as const, href: `${base}/pessoas` },
          ]}
        />
      </div>
      <div className="mt-6">{children}</div>
    </ProvedorDeAbas>
  );
}
