import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { ehDoTime, ehGestor } from "@/casos-de-uso/acesso";
import { listarChamados } from "@/casos-de-uso/chamados";
import { type StatusDoChamado, statusDoChamado } from "@/casos-de-uso/derivacao";
import { nomeDoTipo } from "@/componentes/chamados";
import { contarPorStatus } from "@/componentes/distribuicao";
import { botaoDeAcao, botaoSecundario, campo, link, rotulo } from "@/componentes/estilos";
import { LinhaDeChamado, listaDeLinhas } from "@/componentes/linha-de-chamado";
import { LembrarFiltros } from "@/componentes/lembrar-filtros";
import { CabecalhoDePagina, Vazio } from "@/componentes/pagina";
import { tipoDeChamado } from "@/db/esquema";
import { contexto } from "@/servidor/contexto";
import { carregarProjeto } from "@/servidor/projeto";
import { BotaoLimparFiltro, FiltroDeStatus } from "./filtro-de-status";

export const metadata: Metadata = { title: "Chamados" };

const COOKIE_DE_STATUS = "intervo_chamados_status";

const umPrazo = (valor: string, doTime: boolean) =>
  valor === "fora" || (doTime && (valor === "perto" || valor === "estourada")) ? valor : "";

/** Um status por vez; sem status (ou valor inválido) mostra todos. */
function interpretarStatus(bruto: string | string[] | undefined): StatusDoChamado | null {
  const valor = Array.isArray(bruto) ? bruto[0] : bruto;
  return (statusDoChamado as readonly string[]).includes(valor ?? "")
    ? (valor as StatusDoChamado)
    : null;
}

export default async function PaginaDeChamados({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ status?: string | string[]; tipo?: string; busca?: string; parados?: string; prazo?: string }>;
}) {
  const { usuario, projeto } = await carregarProjeto((await params).id);
  const consulta = await searchParams;
  const texto = (valor: unknown) => (typeof valor === "string" ? valor : "");
  const cookieSalvo = (await cookies()).get(COOKIE_DE_STATUS)?.value;
  // prioridade: endereço atual > escolha persistida no cookie > todos
  const statusBruto =
    consulta.status !== undefined
      ? consulta.status
      : cookieSalvo !== undefined
        ? decodeURIComponent(cookieSalvo)
        : undefined;
  const selecionado = interpretarStatus(statusBruto);
  const tipo = texto(consulta.tipo);
  const busca = texto(consulta.busca);
  const gestor = ehGestor(usuario.papel);
  const parados = gestor && consulta.parados === "sim";
  const doTime = ehDoTime(usuario.papel);
  // perto e estourada são do Time; o negócio só vê fora do prazo
  const prazo = umPrazo(texto(consulta.prazo), doTime);

  const ctx = contexto();
  const [todosDoProjeto, chamados] = await Promise.all([
    listarChamados(ctx, usuario, projeto.id),
    listarChamados(ctx, usuario, projeto.id, {
      status: selecionado ?? "",
      tipo,
      busca,
      parados,
      prazo,
    }),
  ]);
  // os números da faixa são do Projeto inteiro, não do filtro
  const contagem = contarPorStatus(todosDoProjeto);
  const filtrando = Boolean(selecionado || tipo || busca.trim() || parados || prazo);
  const base = `/projetos/${projeto.id}`;
  const hoje = ctx.agora().toISOString().slice(0, 10);
  // o arquivo leva os filtros que estão na tela, inclusive o status lembrado no cookie
  const filtrosDoArquivo = new URLSearchParams({
    ...(selecionado && { status: selecionado }),
    ...(tipo && { tipo }),
    ...(busca.trim() && { busca: busca.trim() }),
    ...(parados && { parados: "sim" }),
    ...(prazo && { prazo }),
  }).toString();

  return (
    <div className="mx-auto max-w-6xl">
      <LembrarFiltros />
      <CabecalhoDePagina titulo="Chamados">
        <div className="flex flex-wrap items-center gap-2">
          <a
            href={`${base}/exportar/chamados${filtrosDoArquivo && `?${filtrosDoArquivo}`}`}
            download
            className={botaoSecundario}
          >
            Exportar CSV
          </a>
          {gestor && !projeto.arquivado && (
            <Link href={`${base}/importar`} className={botaoSecundario}>
              Importar CSV
            </Link>
          )}
          {usuario.papel === "negocio" && (
            <Link href={`${base}/chamados/novo`} className={botaoDeAcao}>
              Abrir Chamado
            </Link>
          )}
        </div>
      </CabecalhoDePagina>

      <FiltroDeStatus
        base={base}
        selecionado={selecionado}
        contagem={contagem}
        tipo={tipo}
        busca={busca}
        parados={parados}
        prazo={prazo}
      />

      {/* key: ao restaurar filtros sem recarregar a página, os campos precisam mostrar os novos valores */}
      <form key={`${tipo}|${busca}|${parados}|${prazo}`} role="search" className="mt-5 grid grid-cols-2 items-end gap-3 sm:grid-cols-[1fr_auto_auto_auto_auto]">
        <div className="col-span-2 flex flex-col gap-1.5 sm:col-span-1">
          <label htmlFor="busca" className={rotulo}>
            Buscar
          </label>
          <input
            id="busca"
            name="busca"
            type="search"
            defaultValue={busca}
            placeholder="Número, título ou descrição…"
            autoComplete="off"
            className={campo}
          />
        </div>
        {/* preserva o status marcado na faixa acima ao filtrar por texto ou tipo */}
        {selecionado && <input type="hidden" name="status" value={selecionado} />}
        <div className="col-span-2 flex flex-col gap-1.5 sm:col-span-1">
          <label htmlFor="tipo" className={rotulo}>
            Tipo
          </label>
          <select id="tipo" name="tipo" defaultValue={tipo} className={campo}>
            <option value="">Todos</option>
            {tipoDeChamado.enumValues.map((valor) => (
              <option key={valor} value={valor}>
                {nomeDoTipo[valor]}
              </option>
            ))}
          </select>
        </div>
        {gestor && (
          <label className="col-span-2 flex min-h-11 items-center gap-2 text-sm sm:col-span-1 sm:min-h-10">
            <input type="checkbox" name="parados" value="sim" defaultChecked={parados} />
            Só parados
          </label>
        )}
        <div className="col-span-2 flex flex-col gap-1.5 sm:col-span-1">
          <label htmlFor="prazo" className={rotulo}>
            Prazo
          </label>
          <select id="prazo" name="prazo" defaultValue={prazo} className={campo}>
            <option value="">Todos</option>
            {doTime && <option value="perto">Meta perto do prazo</option>}
            {doTime && <option value="estourada">Meta estourada</option>}
            <option value="fora">Fora do prazo</option>
          </select>
        </div>
        <div className="col-span-2 flex items-center gap-3 sm:col-span-1">
          <button type="submit" className={botaoSecundario}>
            Filtrar
          </button>
          {filtrando && <BotaoLimparFiltro base={base} />}
        </div>
      </form>

      <div className="mt-6">
        {chamados.length === 0 ? (
          <Vazio>
            {todosDoProjeto.length > 0 ? (
              "Nenhum Chamado corresponde ao filtro."
            ) : usuario.papel === "negocio" ? (
              <>
                Este Projeto ainda não tem Chamados.{" "}
                <Link href={`${base}/chamados/novo`} className={link}>
                  Abra o primeiro
                </Link>
                .
              </>
            ) : (
              "Este Projeto ainda não tem Chamados. Eles chegam quando a área de negócio os abre."
            )}
          </Vazio>
        ) : (
          <ul className={listaDeLinhas}>
            {chamados.map((chamado) => (
              <LinhaDeChamado
                key={chamado.id}
                href={`${base}/chamados/${chamado.id}`}
                chamado={chamado}
                hoje={hoje}
              />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
