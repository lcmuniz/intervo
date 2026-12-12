import { tituloDePagina } from "./estilos";

/** Cabeçalho de página: título à esquerda e, se houver, a ação principal à direita. */
export function CabecalhoDePagina({
  titulo,
  descricao,
  children,
}: {
  titulo: string;
  descricao?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
      <div>
        <h1 className={tituloDePagina}>{titulo}</h1>
        {descricao && <p className="mt-1 max-w-prose text-apoio">{descricao}</p>}
      </div>
      {children}
    </div>
  );
}

/** Estado vazio: diz o que falta e, quando há o que fazer, convida à ação. */
export function Vazio({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-xl border border-dashed border-linha bg-papel px-5 py-8 text-apoio">
      {children}
    </p>
  );
}
