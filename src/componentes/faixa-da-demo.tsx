import { contexto } from "@/servidor/contexto";

/** Aviso fixo da demonstração pública. Só aparece com MODO_DEMO; em telas renderizadas por requisição. */
export function FaixaDaDemo({ className = "" }: { className?: string }) {
  if (!contexto().modoDemo) return null;
  return (
    <p role="note" className={`bg-tinta px-4 py-2 text-center text-sm font-medium text-white ${className}`}>
      Demonstração: os dados voltam ao início todo dia às 4h.
    </p>
  );
}
