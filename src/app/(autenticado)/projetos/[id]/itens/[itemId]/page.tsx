import { codigoDoItem } from "@/casos-de-uso/integracao-git";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { listarAlteracoesDoItem } from "@/casos-de-uso/alteracoes";
import { codigoDoEpico } from "@/casos-de-uso/epicos";
import { obterItem } from "@/casos-de-uso/itens";
import { SecaoDeAlteracoes } from "@/componentes/alteracoes";
import { ListaDeAnexos } from "@/componentes/anexos";
import { CamposDoItem } from "@/componentes/campos-do-item";
import { nomeDaUrgencia } from "@/componentes/chamados";
import { botaoSecundario, cartao, link, tituloDePagina, tituloDeSecao } from "@/componentes/estilos";
import { Formulario } from "@/componentes/formulario";
import { nomeDoStatusDoItem, nomeDoTipoDeItem, tomDoStatusDoItem } from "@/componentes/itens";
import { Selo } from "@/componentes/status";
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
  const alteracoes = await listarAlteracoesDoItem(contexto(), usuario, item.id);
  const origem = item.chamado && (
    <p className="mt-2 text-sm">
      Chamado de origem:{" "}
      <Link href={`${base}/chamados/${item.chamado.id}`} className={link}>
        <span className="font-mono text-apoio tabular-nums">#{item.chamado.numero}</span>{" "}
        {item.chamado.titulo}
      </Link>{" "}
      <span className="text-apoio">
        (urgência {nomeDaUrgencia[item.chamado.urgencia].toLowerCase()})
      </span>
    </p>
  );
  const epicoDoItem = item.epico && (
    <p className="mt-2 text-sm">
      Épico:{" "}
      <Link href={`${base}/epicos/${item.epico.id}`} className={link}>
        <span className="text-apoio tabular-nums">{codigoDoEpico(item.epico.numero)}</span> {item.epico.titulo}
      </Link>
    </p>
  );
  const anexosDoItem = item.anexos.length > 0 && (
    <div className="mt-3">
      <p className="text-sm font-medium">Anexos do Chamado</p>
      <ListaDeAnexos anexos={item.anexos} />
    </div>
  );

  if (item.cancelado) {
    return (
      <div className="flex max-w-2xl flex-col gap-6">
        <article className={cartao}>
          <p className="text-sm">
            <Link href={`${base}/backlog`} className={link}>
              Backlog
            </Link>
          </p>
          <h1 className={`mt-3 ${tituloDePagina}`}>
            <span className="mr-2 font-normal text-apoio tabular-nums">{codigoDoItem(item.numero)}</span>
            {item.titulo}
          </h1>
          <p className="mt-3 flex flex-wrap items-center gap-2 text-sm text-apoio">
            <Selo>Cancelado</Selo>
            {nomeDoTipoDeItem[item.tipo]}
          </p>
          {origem}
          {epicoDoItem}
          {anexosDoItem}
          {item.descricao && <p className="mt-4 max-w-prose whitespace-pre-wrap">{item.descricao}</p>}
        </article>
        <SecaoDeAlteracoes alteracoes={alteracoes} />
      </div>
    );
  }

  const { responsaveis, chamados, epicos } = await opcoesDoItem(usuario, projeto.id);
  // o Épico atual continua escolhível mesmo encerrado
  const epicosEscolhiveis =
    item.epico && !epicos.some((e) => e.id === item.epico!.id) ? [item.epico, ...epicos] : epicos;
  // o Chamado atual do Item continua escolhível mesmo que já não esteja Em análise
  const chamadosEscolhiveis =
    item.chamado && !chamados.some((c) => c.id === item.chamado!.id)
      ? [item.chamado, ...chamados]
      : chamados;

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <div className={cartao}>
        <p className="text-sm">
          <Link href={`${base}/backlog`} className={link}>
            Backlog
          </Link>
        </p>
        <h1 className={`mt-3 ${tituloDePagina}`}>
          <span className="mr-2 font-normal text-apoio tabular-nums">{codigoDoItem(item.numero)}</span>
          {item.titulo}
        </h1>
        <p className="mt-3 flex flex-wrap items-center gap-2 text-sm text-apoio">
          <span className="sr-only">Status: </span>
          <Selo tom={tomDoStatusDoItem[item.status]}>{nomeDoStatusDoItem[item.status]}</Selo>
          {item.sprint?.nome ?? "No Backlog"}
        </p>
        {origem}
        {epicoDoItem}
        {anexosDoItem}
        <div className="mt-5 border-t border-linha pt-4">
          <Formulario acao={acaoEditarItem} enviar="Salvar">
            <input type="hidden" name="itemId" value={item.id} />
            <CamposDoItem
              responsaveis={responsaveis}
              chamados={chamadosEscolhiveis}
              epicos={epicosEscolhiveis}
              inicial={{
                titulo: item.titulo,
                descricao: item.descricao,
                tipo: item.tipo,
                pontos: item.pontos,
                responsavelId: item.responsavel?.id ?? null,
                chamadoId: item.chamado?.id ?? null,
                epicoId: item.epico?.id ?? null,
              }}
            />
          </Formulario>
        </div>
      </div>

      <section aria-labelledby="cancelar" className={cartao}>
        <h2 id="cancelar" className={tituloDeSecao}>
          Cancelar Item
        </h2>
        <p className="mt-1 mb-4 text-sm text-apoio">
          O Item sai do Backlog e não pode mais ser alterado. Nada é apagado.
        </p>
        <Formulario
          acao={acaoCancelarItem}
          enviar="Cancelar este Item"
          classeDoBotao={botaoSecundario}
          confirmar="O Item sai do Backlog e da Sprint e não pode mais ser alterado."
          className="flex flex-col items-start gap-2"
        >
          <input type="hidden" name="itemId" value={item.id} />
        </Formulario>
      </section>

      <SecaoDeAlteracoes alteracoes={alteracoes} />
    </div>
  );
}
