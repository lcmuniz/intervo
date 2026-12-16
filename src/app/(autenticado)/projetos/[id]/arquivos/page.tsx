import type { Metadata } from "next";
import Link from "next/link";
import { ehDoTime } from "@/casos-de-uso/acesso";
import { listarArquivosDoProjeto } from "@/casos-de-uso/anexos";
import { LinkDoAnexo } from "@/componentes/anexos";
import { dataEHora } from "@/componentes/chamados";
import { botaoSecundario, campo, link, rotulo } from "@/componentes/estilos";
import { listaDeLinhas } from "@/componentes/linha-de-chamado";
import { CabecalhoDePagina, Vazio } from "@/componentes/pagina";
import { Selo } from "@/componentes/status";
import { contexto } from "@/servidor/contexto";
import { carregarProjeto } from "@/servidor/projeto";

export const metadata: Metadata = { title: "Arquivos" };

const TIPOS = { imagem: "Imagens", pdf: "PDF", outros: "Outros" };

export default async function PaginaDeArquivos({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { usuario, projeto } = await carregarProjeto((await params).id);
  const consulta = await searchParams;
  const texto = (valor: unknown) => (typeof valor === "string" ? valor : "");
  const busca = texto(consulta.busca).trim();
  const tipo = Object.hasOwn(TIPOS, texto(consulta.tipo)) ? texto(consulta.tipo) : "";
  const pagina = /^[1-9]\d{0,4}$/.test(texto(consulta.pagina)) ? Number(consulta.pagina) : 1;
  const { arquivos, temMais } = await listarArquivosDoProjeto(contexto(), usuario, projeto.id, {
    busca,
    tipo,
    pagina,
  });

  const base = `/projetos/${projeto.id}`;
  const daPagina = (numero: number) =>
    `${base}/arquivos?${new URLSearchParams({
      ...(busca && { busca }),
      ...(tipo && { tipo }),
      ...(numero > 1 && { pagina: String(numero) }),
    })}`;
  const filtrando = Boolean(busca || tipo);

  return (
    <div className="mx-auto max-w-6xl">
      <CabecalhoDePagina
        titulo="Arquivos"
        descricao={`Tudo o que foi anexado aos Chamados deste Projeto${ehDoTime(usuario.papel) ? ", inclusive em comentários internos" : ""}.`}
      />

      {/* key: ao limpar o filtro, os campos precisam mostrar os novos valores */}
      <form key={`${busca}|${tipo}`} role="search" className="mt-5 grid items-end gap-3 sm:grid-cols-[1fr_auto_auto]">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="busca" className={rotulo}>
            Buscar pelo nome
          </label>
          <input id="busca" name="busca" type="search" defaultValue={busca} autoComplete="off" className={campo} />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="tipo" className={rotulo}>
            Tipo
          </label>
          <select id="tipo" name="tipo" defaultValue={tipo} className={campo}>
            <option value="">Todos</option>
            {Object.entries(TIPOS).map(([valor, nome]) => (
              <option key={valor} value={valor}>
                {nome}
              </option>
            ))}
          </select>
        </div>
        <div className="flex items-center gap-3">
          <button type="submit" className={botaoSecundario}>
            Filtrar
          </button>
          {filtrando && (
            <Link href={`${base}/arquivos`} className={link}>
              Limpar
            </Link>
          )}
        </div>
      </form>

      <div className="mt-6">
        {arquivos.length === 0 ? (
          <Vazio>
            {filtrando || pagina > 1
              ? "Nenhum arquivo corresponde ao filtro."
              : "Nenhum arquivo foi anexado aos Chamados deste Projeto."}
          </Vazio>
        ) : (
          <ul aria-label="Arquivos" className={listaDeLinhas}>
            {arquivos.map((arquivo) => (
              <li key={arquivo.id} className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2 px-4 py-3 sm:px-5">
                <div className="min-w-0 break-words sm:flex-1">
                  <LinkDoAnexo anexo={arquivo} />
                </div>
                <div className="min-w-0 text-sm text-apoio sm:w-1/2">
                  <p className="break-words">
                    <Link href={`${base}/chamados/${arquivo.chamado.id}`} className={link}>
                      #{arquivo.chamado.numero} {arquivo.chamado.titulo}
                    </Link>
                  </p>
                  <p className="mt-1">
                    Enviado por {arquivo.autor} em{" "}
                    <span className="tabular-nums">{dataEHora(arquivo.enviadoEm)}</span>
                  </p>
                  {arquivo.interno && <Selo tom="aviso">Interno: só o Time vê</Selo>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {(pagina > 1 || temMais) && (
        <nav aria-label="Páginas" className="mt-4 flex items-center gap-3 text-sm">
          {pagina > 1 && (
            <Link href={daPagina(pagina - 1)} className={botaoSecundario}>
              Mais novos
            </Link>
          )}
          <span className="text-apoio">Página {pagina}</span>
          {temMais && (
            <Link href={daPagina(pagina + 1)} className={botaoSecundario}>
              Mais antigos
            </Link>
          )}
        </nav>
      )}
    </div>
  );
}
