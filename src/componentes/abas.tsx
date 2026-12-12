"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icone, type NomeDoIcone } from "./icones";

type Aba = {
  titulo: string;
  icone?: NomeDoIcone;
  href: string;
  /** Outros endereços que também pertencem a esta aba. */
  tambem?: string[];
  /** A aba inicial: fica ativa em qualquer endereço que não seja de outra aba. */
  raiz?: boolean;
};

/** Navegação entre as seções de um Projeto. No celular as seções quebram de linha, sem rolagem lateral. */
export function Abas({ abas }: { abas: Aba[] }) {
  const caminho = usePathname();
  const cobre = (aba: Aba) =>
    [aba.href, ...(aba.tambem ?? [])].some((prefixo) => caminho.startsWith(prefixo));
  const outras = abas.filter((aba) => !aba.raiz);

  return (
    <nav aria-label="Seções do Projeto" className="flex flex-wrap gap-x-1 gap-y-1 border-b border-linha">
      {abas.map((aba) => {
        const atual = aba.raiz ? !outras.some(cobre) : cobre(aba);
        return (
          <Link
            key={aba.href}
            href={aba.href}
            aria-current={atual ? "page" : undefined}
            className={`-mb-px inline-flex min-h-11 items-center gap-2 border-b-2 px-3 text-sm transition-colors duration-150 motion-reduce:transition-none ${
              atual
                ? "border-teal-escuro font-semibold text-tinta"
                : "border-transparent font-medium text-apoio hover:border-linha hover:text-tinta"
            }`}
          >
            {aba.icone && <Icone nome={aba.icone} className="size-4.5" />}
            {aba.titulo}
          </Link>
        );
      })}
    </nav>
  );
}
