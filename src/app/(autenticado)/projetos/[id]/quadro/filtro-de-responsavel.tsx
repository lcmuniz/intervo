"use client";

import { usePathname, useRouter } from "next/navigation";
import { campo, rotulo } from "@/componentes/estilos";

/** Escolher o Responsável já filtra o Quadro, sem botão. */
export function FiltroDeResponsavel({
  responsavelId,
  responsaveis,
}: {
  responsavelId: string | null;
  responsaveis: { id: string; nome: string }[];
}) {
  const roteador = useRouter();
  const caminho = usePathname();
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor="responsavel" className={rotulo}>
        Responsável
      </label>
      <select
        id="responsavel"
        value={responsavelId ?? ""}
        onChange={(evento) => {
          const escolhido = evento.target.value;
          roteador.replace(escolhido ? `${caminho}?responsavel=${escolhido}` : caminho, { scroll: false });
        }}
        className={campo}
      >
        <option value="">Todos</option>
        {responsaveis.map((pessoa) => (
          <option key={pessoa.id} value={pessoa.id}>
            {pessoa.nome}
          </option>
        ))}
      </select>
    </div>
  );
}
