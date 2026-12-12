import { dividirEmMencoes } from "@/casos-de-uso/mencoes";

/** Texto de comentário com as menções @username destacadas. */
export function TextoComMencoes({ texto }: { texto: string }) {
  return dividirEmMencoes(texto).map((trecho, i) =>
    trecho.mencao ? (
      <strong key={i} className="font-semibold text-teal-escuro">
        {trecho.texto}
      </strong>
    ) : (
      trecho.texto
    ),
  );
}
