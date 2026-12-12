"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icone, type NomeDoIcone } from "./icones";

/**
 * Navegação principal, na barra lateral escura (ou no topo, no celular).
 * "Projetos" cobre também as páginas dentro de um Projeto.
 */
export function NavegacaoPrincipal({
  links,
}: {
  links: { titulo: string; href: string; icone: NomeDoIcone; contagem?: number }[];
}) {
  const caminho = usePathname();
  const ativo = (href: string) =>
    href === "/" ? caminho === "/" || caminho.startsWith("/projetos") : caminho.startsWith(href);

  return (
    <nav aria-label="Principal" className="flex flex-wrap gap-1 lg:flex-col">
      {links.map((link) => (
        <Link
          key={link.href}
          href={link.href}
          aria-current={ativo(link.href) ? "page" : undefined}
          className={`inline-flex min-h-11 items-center gap-2.5 rounded-lg px-3 text-sm transition-colors duration-150 motion-reduce:transition-none ${
            ativo(link.href)
              ? "bg-teal font-semibold text-white"
              : "font-medium text-white/80 hover:bg-white/10 hover:text-white"
          }`}
        >
          <Icone nome={link.icone} />
          {link.titulo}
          {link.contagem ? (
            <span className="ml-auto rounded-full bg-acao px-2 py-0.5 text-xs font-bold text-white tabular-nums">
              {link.contagem}
              <span className="sr-only"> aguardando</span>
            </span>
          ) : null}
        </Link>
      ))}
    </nav>
  );
}
