/**
 * Marca do Intervo: o percurso do Chamado em três paradas (a vencida, a atual e a que falta).
 * O mesmo desenho de src/app/icon.svg. `claro` é a versão para fundo escuro, sem o quadrado.
 */
export function Logo({ claro = false, className = "size-8" }: { claro?: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={`shrink-0 ${className}`}>
      <rect width="32" height="32" rx="8" fill={claro ? "#0d9488" : "#0f766e"} />
      <path d="M8 22.5 16 15" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="20.7" cy="10.8" r="0.7" fill="#99f6e4" />
      <circle cx="8" cy="22.5" r="3" fill="#fff" />
      <circle cx="16" cy="15" r="5" fill="#fff" />
      <circle cx="16" cy="15" r="2.2" fill="#c2410c" />
      <circle cx="24.5" cy="7.5" r="2.75" fill="none" stroke="#99f6e4" strokeWidth="2" />
    </svg>
  );
}
