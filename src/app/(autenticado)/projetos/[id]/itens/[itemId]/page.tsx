import { codigoDoItem } from "@/casos-de-uso/integracao-git";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { listarAlteracoesDoItem } from "@/casos-de-uso/alteracoes";
import { textoDoBloqueio } from "@/casos-de-uso/bloqueios";
import {
  listarComentariosDoItem,
  listarPessoasMencionaveis,
  TAMANHO_MAXIMO_DO_COMENTARIO,
} from "@/casos-de-uso/comentarios";
import { codigoDoEpico } from "@/casos-de-uso/epicos";
import { obterItem } from "@/casos-de-uso/itens";
import { EstaNaAba } from "@/componentes/abas";
import { SecaoDeAlteracoes } from "@/componentes/alteracoes";
import { ListaDeAnexos } from "@/componentes/anexos";
import { CampoDeComentario } from "@/componentes/campo-de-comentario";
import { CamposDoItem } from "@/componentes/campos-do-item";
import { nomeDaUrgencia } from "@/componentes/chamados";
import { ListaDeComentarios } from "@/componentes/comentarios";
import {
  botaoPrimario,
  botaoSecundario,
  campo,
  cartao,
  link,
  rotulo,
  tituloDePagina,
  tituloDeSecao,
} from "@/componentes/estilos";
import { Formulario } from "@/componentes/formulario";
import { nomeDoStatusDoItem, nomeDoTipoDeItem, tomDoStatusDoItem } from "@/componentes/itens";
import { Selo } from "@/componentes/status";
import { contexto } from "@/servidor/contexto";
import { carregarProjeto, ou404 } from "@/servidor/projeto";
import { acaoEditarComentario } from "../../chamados/acoes";
import {
  acaoAdicionarBloqueio,
  acaoCancelarItem,
  acaoComentarNoItem,
  acaoEditarItem,
  acaoRemoverBloqueio,
} from "../acoes";
import { Campo } from "@/componentes/campo";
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
  // onde o Item está agora; cancelado, ele não está em lugar nenhum e a volta é pelo Backlog
  const lugar =
    item.cancelado || !item.sprint
      ? { titulo: "Backlog", href: `${base}/backlog` }
      : item.sprint.situacao === "ativa"
        ? { titulo: "Quadro", href: `${base}/quadro` }
        : { titulo: "Sprints", href: `${base}/sprints` };
  const [alteracoes, comentarios, pessoas] = await Promise.all([
    listarAlteracoesDoItem(contexto(), usuario, item.id),
    listarComentariosDoItem(contexto(), usuario, item.id),
    listarPessoasMencionaveis(contexto(), usuario, projeto.id),
  ]);
  const secaoDeComentarios = (
    <section aria-labelledby="comentarios" className={cartao}>
      <h2 id="comentarios" className={tituloDeSecao}>
        Comentários
      </h2>
      <p className="mt-1 text-sm text-apoio">
        Só o Time vê. Para falar com o negócio, comente no Chamado.
      </p>
      <ListaDeComentarios comentarios={comentarios} acaoEditar={acaoEditarComentario} />
      <div className="mt-5 border-t border-linha pt-4">
        <Formulario acao={acaoComentarNoItem} enviar="Comentar" classeDoBotao={`${botaoPrimario} self-start`}>
          <input type="hidden" name="itemId" value={item.id} />
          <div className="flex flex-col gap-1.5">
            <label htmlFor="texto" className={rotulo}>
              Novo comentário
            </label>
            <CampoDeComentario
              pessoas={pessoas}
              sempreInterno
              id="texto"
              name="texto"
              rows={3}
              required
              maxLength={TAMANHO_MAXIMO_DO_COMENTARIO}
              aria-describedby="dica-do-comentario"
              className={campo}
            />
            <p id="dica-do-comentario" className="text-sm text-apoio">
              Digite @ para citar alguém do Time; a pessoa citada é notificada.
            </p>
          </div>
        </Formulario>
      </div>
    </section>
  );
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
  const pendentes = item.bloqueadores.filter((b) => b.pendente).map((b) => b.numero);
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
          <EstaNaAba href={lugar.href} />
          <p className="text-sm">
            <Link href={lugar.href} className={link}>
              {lugar.titulo}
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
        {secaoDeComentarios}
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
        <EstaNaAba href={lugar.href} />
        <p className="text-sm">
          <Link href={lugar.href} className={link}>
            {lugar.titulo}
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
          {pendentes.length > 0 && <Selo tom="aviso">{textoDoBloqueio(pendentes)}</Selo>}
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

      {secaoDeComentarios}

      <section aria-labelledby="bloqueios" className={cartao}>
        <h2 id="bloqueios" className={tituloDeSecao}>
          Bloqueios
        </h2>
        <p className="mt-1 text-sm text-apoio">
          Itens deste Projeto que precisam terminar antes deste. O selo some quando o bloqueador é concluído ou
          cancelado.
        </p>
        {item.bloqueadores.length > 0 && (
          <ul className="mt-3 flex flex-col gap-2">
            {item.bloqueadores.map((bloqueador) => (
              <li key={bloqueador.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="flex flex-wrap items-center gap-2">
                  <Link href={`${base}/itens/${bloqueador.id}`} className={link}>
                    <span className="mr-1 font-normal text-apoio tabular-nums">{codigoDoItem(bloqueador.numero)}</span>
                    {bloqueador.titulo}
                  </Link>
                  {bloqueador.cancelado ? (
                    <Selo>Cancelado</Selo>
                  ) : (
                    <Selo tom={tomDoStatusDoItem[bloqueador.status]}>{nomeDoStatusDoItem[bloqueador.status]}</Selo>
                  )}
                </span>
                <Formulario
                  acao={acaoRemoverBloqueio}
                  enviar="Remover"
                  descricaoDoBotao={`Remover o bloqueio por ${codigoDoItem(bloqueador.numero)}`}
                  classeDoBotao={botaoSecundario}
                >
                  <input type="hidden" name="itemId" value={item.id} />
                  <input type="hidden" name="bloqueadoPorId" value={bloqueador.id} />
                </Formulario>
              </li>
            ))}
          </ul>
        )}
        <Formulario
          acao={acaoAdicionarBloqueio}
          enviar="Adicionar bloqueio"
          classeDoBotao={botaoSecundario}
          className="mt-4 flex flex-wrap items-end gap-3"
        >
          <input type="hidden" name="itemId" value={item.id} />
          <Campo nome="bloqueador" titulo="Bloqueado por (ex.: I-12)" required autoComplete="off" />
        </Formulario>
      </section>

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
