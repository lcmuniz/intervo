import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { obterItem } from "@/casos-de-uso/itens";
import { CamposDoItem } from "@/componentes/campos-do-item";
import { nomeDaUrgencia } from "@/componentes/chamados";
import { botaoSecundario, cartao } from "@/componentes/estilos";
import { Formulario } from "@/componentes/formulario";
import { nomeDoStatusDoItem, nomeDoTipoDeItem } from "@/componentes/itens";
import { contexto } from "@/servidor/contexto";
import { carregarProjeto, ou404 } from "@/servidor/projeto";
import { acaoCancelarItem, acaoEditarItem } from "../acoes";
import { opcoesDoItem } from "../opcoes";

export const metadata: Metadata = { title: "Item" };

export default async function PaginaDoItem({
  params,
}: {
  params: Promise<{ id: string; itemId: string }>;
}) {
  const { id, itemId } = await params;
  const { usuario, projeto } = await carregarProjeto(id);
  const item = await ou404(obterItem(contexto(), usuario, itemId));
  // o endereço precisa ser coerente: o Item é deste Projeto
  if (item.projetoId !== projeto.id) notFound();
  const base = `/projetos/${projeto.id}`;
  const origem = item.chamado && (
    <p className="mt-2 text-sm">
      Chamado de origem:{" "}
      <Link href={`${base}/chamados/${item.chamado.id}`} className="font-medium underline">
        {item.chamado.titulo}
      </Link>{" "}
      <span className="text-neutral-600">(Urgência {nomeDaUrgencia[item.chamado.urgencia]})</span>
    </p>
  );

  if (item.cancelado) {
    return (
      <article className={`max-w-2xl ${cartao}`}>
        <p className="text-sm">
          <Link href={`${base}/backlog`} className="underline">
            Backlog
          </Link>
        </p>
        <h1 className="mt-2 text-xl font-semibold">
          {item.titulo}
          <span className="ml-3 rounded bg-neutral-200 px-2 py-0.5 align-middle text-sm font-normal">
            Cancelado
          </span>
        </h1>
        <p className="mt-1 text-sm text-neutral-600">{nomeDoTipoDeItem[item.tipo]}</p>
        {origem}
        {item.descricao && <p className="mt-4 whitespace-pre-wrap">{item.descricao}</p>}
      </article>
    );
  }

  const { responsaveis, chamados } = await opcoesDoItem(usuario, projeto.id);
  // o Chamado atual do Item continua escolhível mesmo que já não esteja Em análise
  const chamadosEscolhiveis =
    item.chamado && !chamados.some((c) => c.id === item.chamado!.id)
      ? [item.chamado, ...chamados]
      : chamados;

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <div className={cartao}>
        <p className="text-sm">
          <Link href={`${base}/backlog`} className="underline">
            Backlog
          </Link>
        </p>
        <h1 className="mt-2 text-xl font-semibold">{item.titulo}</h1>
        <p className="mt-1 text-sm text-neutral-600">
          Status: {nomeDoStatusDoItem[item.status]} · {item.sprint?.nome ?? "No Backlog"}
        </p>
        {origem}
        <div className="mt-5 border-t border-neutral-200 pt-4">
          <Formulario acao={acaoEditarItem} enviar="Salvar">
            <input type="hidden" name="itemId" value={item.id} />
            <CamposDoItem
              responsaveis={responsaveis}
              chamados={chamadosEscolhiveis}
              inicial={{
                titulo: item.titulo,
                descricao: item.descricao,
                tipo: item.tipo,
                pontos: item.pontos,
                responsavelId: item.responsavel?.id ?? null,
                chamadoId: item.chamado?.id ?? null,
              }}
            />
          </Formulario>
        </div>
      </div>

      <section aria-labelledby="cancelar" className={cartao}>
        <h2 id="cancelar" className="text-lg font-semibold">
          Cancelar Item
        </h2>
        <p className="mt-1 mb-4 text-sm text-neutral-600">
          O Item sai do Backlog e não pode mais ser alterado. Nada é apagado.
        </p>
        <Formulario
          acao={acaoCancelarItem}
          enviar="Cancelar este Item"
          classeDoBotao={botaoSecundario}
          className="flex flex-col items-start gap-2"
        >
          <input type="hidden" name="itemId" value={item.id} />
        </Formulario>
      </section>
    </div>
  );
}
