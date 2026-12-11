"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type Aba = {
  titulo: string;
  href: string;
  /** Outros endereços que também pertencem a esta aba. */
  tambem?: string[];
  /** A aba inicial: fica ativa em qualquer endereço que não seja de outra aba. */
  raiz?: boolean;
};

/** Navegação entre as seções de um Projeto. */
export function Abas({ abas }: { abas: Aba[] }) {
  const caminho = usePathname();
  const cobre = (aba: Aba) =>
    [aba.href, ...(aba.tambem ?? [])].some((prefixo) => caminho.startsWith(prefixo));
  const outras = abas.filter((aba) => !aba.raiz);

  return (
    <nav aria-label="Seções do Projeto" className="mt-4 flex gap-1 border-b border-neutral-200">
      {abas.map((aba) => {
        const atual = aba.raiz ? !outras.some(cobre) : cobre(aba);
        return (
          <Link
            key={aba.href}
            href={aba.href}
            aria-current={atual ? "page" : undefined}
            className={`-mb-px border-b-2 px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 ${
              atual
                ? "border-neutral-900 font-medium"
                : "border-transparent text-neutral-600 hover:text-neutral-900"
            }`}
          >
            {aba.titulo}
          </Link>
        );
      })}
    </nav>
  );
}
