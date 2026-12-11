import type { Metadata } from "next";
import { CamposDoItem } from "@/componentes/campos-do-item";
import { cartao } from "@/componentes/estilos";
import { Formulario } from "@/componentes/formulario";
import { carregarProjeto } from "@/servidor/projeto";
import { acaoCriarItem } from "../acoes";
import { opcoesDoItem } from "../opcoes";

export const metadata: Metadata = { title: "Novo Item" };

export default async function PaginaNovoItem({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ chamado?: string }>;
}) {
  const { usuario, projeto } = await carregarProjeto((await params).id);
  const { responsaveis, chamados } = await opcoesDoItem(usuario, projeto.id);
  // quem chega pela página de um Chamado já traz esse Chamado escolhido e volta para ele
  const { chamado } = await searchParams;
  const chamadoDeOrigem = chamados.find((c) => c.id === chamado);

  return (
    <div className={`max-w-2xl ${cartao}`}>
      <h1 className="mb-4 text-lg font-semibold">Novo Item</h1>
      <Formulario acao={acaoCriarItem} enviar="Criar Item">
        <input type="hidden" name="projetoId" value={projeto.id} />
        {chamadoDeOrigem && <input type="hidden" name="voltarPara" value="chamado" />}
        <CamposDoItem
          responsaveis={responsaveis}
          chamados={chamados}
          inicial={
            chamadoDeOrigem && {
              titulo: "",
              descricao: "",
              tipo: "historia",
              pontos: null,
              responsavelId: null,
              chamadoId: chamadoDeOrigem.id,
            }
          }
        />
      </Formulario>
    </div>
  );
}
