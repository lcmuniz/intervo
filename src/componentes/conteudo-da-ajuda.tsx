import Link from "next/link";
import { type IdDoTopico, topicos } from "@/ajuda/topicos";
import type { Papel } from "@/db/esquema";
import { link } from "./estilos";
import { TopicoDeAjuda } from "./topico-de-ajuda";

export function ConteudoDaAjuda({ id, papel, aoSair }: { id: IdDoTopico; papel: Papel; aoSair: () => void }) {
  return (
    <>
      <p className="text-xl font-bold tracking-tight">{topicos[id].titulo}</p>
      <p className="mt-1 mb-6 max-w-prose text-apoio">{topicos[id].resumo}</p>
      <TopicoDeAjuda id={id} papel={papel} />
      {/* o guia completo pede login: quem está de fora fica com a ajuda da tela */}
      {papel !== "externo" && (
        <p className="mt-6 border-t border-linha pt-4 text-sm">
          <Link href={`/ajuda/${papel}`} className={link} onClick={aoSair}>
            Ver o guia completo do seu papel
          </Link>
        </p>
      )}
    </>
  );
}
