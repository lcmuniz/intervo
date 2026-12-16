"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext, useLayoutEffect, useState } from "react";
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

const AbaDaPagina = createContext<{ escolhida: string | null; escolher: (href: string | null) => void }>({
  escolhida: null,
  escolher: () => {},
});

/** Envolve as Abas e a página, para a página poder dizer a que aba pertence. */
export function ProvedorDeAbas({ children }: { children: React.ReactNode }) {
  const [escolhida, escolher] = useState<string | null>(null);
  return <AbaDaPagina value={{ escolhida, escolher }}>{children}</AbaDaPagina>;
}

/** Acende a aba dada enquanto a página está aberta, quando só o endereço não diz qual é (como num Item). */
export function EstaNaAba({ href }: { href: string }) {
  const { escolher } = useContext(AbaDaPagina);
  useLayoutEffect(() => {
    escolher(href);
    return () => escolher(null);
  }, [href, escolher]);
  return null;
}

/** Navegação entre as seções de um Projeto. No celular as seções quebram de linha, sem rolagem lateral. */
export function Abas({ abas }: { abas: Aba[] }) {
  const caminho = usePathname();
  const { escolhida } = useContext(AbaDaPagina);
  const cobre = (aba: Aba) =>
    [aba.href, ...(aba.tambem ?? [])].some((prefixo) => caminho.startsWith(prefixo));
  const outras = abas.filter((aba) => !aba.raiz);

  return (
    <nav aria-label="Seções do Projeto" className="flex flex-wrap gap-y-1 border-b border-linha">
      {abas.map((aba) => {
        const atual = escolhida ? aba.href === escolhida : aba.raiz ? !outras.some(cobre) : cobre(aba);
        return (
          <Link
            key={aba.href}
            href={aba.href}
            aria-current={atual ? "page" : undefined}
            className={`-mb-px inline-flex min-h-11 items-center gap-1.5 border-b-2 px-2.5 text-sm transition-colors duration-150 motion-reduce:transition-none ${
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
