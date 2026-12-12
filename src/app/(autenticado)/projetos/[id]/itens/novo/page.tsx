import type { Metadata } from "next";
import { origemDoNovoItem } from "@/casos-de-uso/itens";
import { EscolhaDeAnexos } from "@/componentes/anexos";
import { CamposDoItem } from "@/componentes/campos-do-item";
import { CopiarDoChamado } from "@/componentes/copiar-do-chamado";
import { botaoDeAcao, cartao, tituloDePagina } from "@/componentes/estilos";
import { Formulario } from "@/componentes/formulario";
import { contexto } from "@/servidor/contexto";
import { carregarProjeto } from "@/servidor/projeto";
import { acaoCriarItem } from "../acoes";
import { opcoesDoItem } from "../opcoes";

export const metadata: Metadata = { title: "Novo Item" };

export default async function PaginaNovoItem({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ chamado?: string; epico?: string }>;
}) {
  const { usuario, projeto } = await carregarProjeto((await params).id);
  const { responsaveis, chamados, epicos } = await opcoesDoItem(usuario, projeto.id);
  // quem chega pela página de um Chamado já traz esse Chamado escolhido e volta para ele
  const { chamado, epico } = await searchParams;
  // quem chega pela página de um Épico já traz esse Épico escolhido
  const epicoDeOrigem = epicos.find((e) => e.id === epico);
  const chamadoDeOrigem = chamados.find((c) => c.id === chamado);
  const origem = chamadoDeOrigem
    ? await origemDoNovoItem(contexto(), usuario, projeto.id, chamadoDeOrigem.id)
    : null;

  return (
    <div className={`max-w-2xl ${cartao}`}>
      <h1 className={`mb-5 ${tituloDePagina}`}>Novo Item</h1>
      <Formulario acao={acaoCriarItem} enviar="Criar Item" classeDoBotao={`${botaoDeAcao} self-start`}>
        <input type="hidden" name="projetoId" value={projeto.id} />
        {chamadoDeOrigem && <input type="hidden" name="voltarPara" value="chamado" />}
        {origem && <CopiarDoChamado titulo={origem.titulo} descricao={origem.descricao} tipo={origem.tipo} />}
        <CamposDoItem
          responsaveis={responsaveis}
          chamados={chamados}
          epicos={epicos}
          inicial={
            (chamadoDeOrigem || epicoDeOrigem) && {
              titulo: "",
              descricao: "",
              tipo: "historia",
              pontos: null,
              responsavelId: null,
              chamadoId: chamadoDeOrigem?.id ?? null,
              epicoId: epicoDeOrigem?.id ?? null,
            }
          }
        />
        {origem && origem.anexos.length > 0 && (
          <EscolhaDeAnexos
            anexos={origem.anexos}
            titulo={`Anexos do Chamado #${chamadoDeOrigem!.numero} que vão para o Item`}
          />
        )}
      </Formulario>
    </div>
  );
}
