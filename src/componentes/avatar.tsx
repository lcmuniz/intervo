// Cinco pares de fundo e texto da paleta, todos com contraste AA.
const cores = [
  "bg-andamento-fundo text-teal-escuro",
  "bg-info-fundo text-info",
  "bg-aviso-fundo text-aviso",
  "bg-sucesso-fundo text-sucesso",
  "bg-erro-fundo text-erro",
];

/** Iniciais da pessoa em um círculo. A cor decorre do nome, então é sempre a mesma para a mesma pessoa. */
export function Avatar({ nome, className = "size-7 text-xs" }: { nome: string; className?: string }) {
  const partes = nome.trim().split(/\s+/);
  const iniciais = (partes[0][0] + (partes.length > 1 ? partes.at(-1)![0] : "")).toUpperCase();
  const cor = cores[[...nome].reduce((soma, letra) => soma + letra.charCodeAt(0), 0) % cores.length];
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-bold ${cor} ${className}`}
    >
      {iniciais}
    </span>
  );
}
