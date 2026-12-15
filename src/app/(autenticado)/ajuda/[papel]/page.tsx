import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { resumoDoPapel, topicos, topicosDoPapel } from "@/ajuda/topicos";
import { cartao, link, tituloDeSecao } from "@/componentes/estilos";
import { CabecalhoDePagina } from "@/componentes/pagina";
import { nomeDoPapel } from "@/componentes/papeis";
import { TopicoDeAjuda } from "@/componentes/topico-de-ajuda";
import { papel as papeis, type Papel } from "@/db/esquema";
import { exigirUsuario } from "@/servidor/sessao";

export const metadata: Metadata = { title: "Ajuda" };

export default async function GuiaDoPapel({ params }: { params: Promise<{ papel: string }> }) {
  await exigirUsuario();
  const { papel: pedido } = await params;
  if (!(papeis.enumValues as readonly string[]).includes(pedido)) notFound();
  const papel = pedido as Papel;
  const ids = topicosDoPapel(papel);

  return (
    <div className="mx-auto max-w-4xl">
      <CabecalhoDePagina titulo={`Guia: ${nomeDoPapel[papel]}`} descricao={resumoDoPapel[papel]} />

      <nav aria-label="Guias por papel" className="mt-5 flex flex-wrap gap-2">
        {papeis.enumValues.map((valor) => (
          <Link
            key={valor}
            href={`/ajuda/${valor}`}
            aria-current={valor === papel ? "page" : undefined}
            className={`inline-flex min-h-11 items-center rounded-lg border px-3 text-sm font-medium sm:min-h-9 ${
              valor === papel
                ? "border-teal-escuro bg-teal-escuro text-white"
                : "border-linha bg-papel text-tinta hover:border-teal"
            }`}
          >
            {nomeDoPapel[valor]}
          </Link>
        ))}
      </nav>

      <nav aria-label="Neste guia" className={`mt-5 ${cartao}`}>
        <ul className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2 lg:grid-cols-3">
          {ids.map((id) => (
            <li key={id}>
              <a href={`#${id}`} className={`inline-block py-2 sm:py-1 ${link}`}>
                {topicos[id].titulo}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <div className="mt-6 flex flex-col gap-6">
        {ids.map((id) => (
          <article key={id} id={id} aria-labelledby={`titulo-${id}`} className={`scroll-mt-4 ${cartao}`}>
            <h2 id={`titulo-${id}`} className={tituloDeSecao}>
              {topicos[id].titulo}
            </h2>
            <p className="mt-1 mb-5 max-w-prose text-apoio">{topicos[id].resumo}</p>
            <TopicoDeAjuda id={id} papel={papel} />
          </article>
        ))}
      </div>
    </div>
  );
}
