/**
 * Ícones da navegação. Desenho próprio, traço único de 1,75 em grade de 20,
 * sempre decorativos: o nome vem em texto ao lado.
 */
const desenhos = {
  ajuda: (
    <>
      <circle cx="10" cy="10" r="7" />
      <path d="M7.9 8a2.1 2.1 0 1 1 3.2 1.800c-.7.45-1.1.9-1.1 1.700M10 13.800v.05" />
    </>
  ),
  arquivos: (
    <path d="m16.5 9.5-6.200 6.200a3.800 3.800 0 0 1-5.400-5.400l6.200-6.200a2.500 2.500 0 0 1 3.600 3.600l-6.200 6.200a1.250 1.250 0 0 1-1.800-1.800l5.500-5.500" />
  ),
  busca: (
    <>
      <circle cx="8.75" cy="8.75" r="5.25" />
      <path d="m12.6 12.6 4.4 4.4" />
    </>
  ),
  copiar: (
    <>
      <rect x="7" y="7" width="10" height="10" rx="1.5" />
      <path d="M13 7V4.5A1.5 1.5 0 0 0 11.5 3h-7A1.5 1.5 0 0 0 3 4.5v7A1.5 1.5 0 0 0 4.5 13H7" />
    </>
  ),
  feito: <path d="m4 10.5 4 4 8-9" />,
  epicos: (
    <>
      <path d="m10 3 7 3.5-7 3.5-7-3.5z" />
      <path d="m3 10 7 3.5 7-3.5M3 13.5l7 3.5 7-3.5" />
    </>
  ),
  painel: (
    <>
      <rect x="3" y="3" width="6" height="6" rx="1.5" />
      <rect x="11" y="3" width="6" height="6" rx="1.5" />
      <rect x="3" y="11" width="6" height="6" rx="1.5" />
      <rect x="11" y="11" width="6" height="6" rx="1.5" />
    </>
  ),
  projetos: <path d="M2.5 6.5a2 2 0 0 1 2-2h3l2 2h6a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2z" />,
  triagem: (
    <>
      <path d="M2.5 11.5 4.6 5a1.5 1.5 0 0 1 1.4-1h8a1.5 1.5 0 0 1 1.4 1l2.1 6.5v3a1.5 1.5 0 0 1-1.5 1.5H4a1.5 1.5 0 0 1-1.5-1.5z" />
      <path d="M2.5 11.5h4l1 2h5l1-2h4" />
    </>
  ),
  notificacoes: (
    <>
      <path d="M15.2 13.5H4.8l1.2-1.6V8.5a4 4 0 1 1 8 0v3.4z" />
      <path d="M8.3 15.8a1.8 1.8 0 0 0 3.4 0" />
    </>
  ),
  usuarios: (
    <>
      <circle cx="7.5" cy="7" r="3" />
      <path d="M2 16.5c.4-2.8 2.6-4.5 5.5-4.5s5.1 1.7 5.5 4.5M13.5 4.3a3 3 0 0 1 0 5.4M15.2 12.3c1.6.700 2.6 2.1 2.8 4.2" />
    </>
  ),
  chamados: (
    <>
      <path d="M4 3.5h12a1.5 1.5 0 0 1 1.5 1.5v7.5A1.5 1.5 0 0 1 16 14h-5l-4 3v-3H4a1.5 1.5 0 0 1-1.5-1.5V5A1.5 1.5 0 0 1 4 3.5z" />
      <path d="M6.5 7.5h7M6.5 10.5h4.5" />
    </>
  ),
  metricas: <path d="M3 3.5v13h14M6 12.5l3.5-4 3 2.5 4.5-5.5" />,
  progresso: <path d="M3 16.5h14M5.5 13.5v-3M10 13.5v-8M14.5 13.5v-5.5" />,
  backlog: <path d="M3.5 5.5h13M3.5 10h13M3.5 14.5h8" />,
  sprints: (
    <>
      <circle cx="10" cy="10" r="7" />
      <path d="M10 6v4l2.8 1.7" />
    </>
  ),
  quadro: (
    <>
      <rect x="3" y="3.5" width="14" height="13" rx="1.5" />
      <path d="M7.7 3.5v13M12.3 3.5v13" />
    </>
  ),
  pessoas: (
    <>
      <circle cx="10" cy="7" r="3" />
      <path d="M4 16.5c.500-3 2.8-4.7 6-4.7s5.5 1.7 6 4.7" />
    </>
  ),
  configuracoes: (
    <>
      <circle cx="10" cy="10" r="2.75" />
      <path d="M10 3.2v1.6M10 15.2v1.6M3.2 10h1.6M15.2 10h1.6M5.2 5.2l1.1 1.1M13.7 13.7l1.1 1.1M14.8 5.2l-1.1 1.1M6.3 13.7l-1.1 1.1" />
    </>
  ),
  sair: <path d="M8 3.5H5A1.5 1.5 0 0 0 3.5 5v10A1.5 1.5 0 0 0 5 16.5h3M12.5 13.5 16 10l-3.5-3.5M16 10H7.5" />,
  arrastar: (
    <>
      <circle cx="7.5" cy="5.5" r=".9" fill="currentColor" />
      <circle cx="12.5" cy="5.5" r=".9" fill="currentColor" />
      <circle cx="7.5" cy="10" r=".9" fill="currentColor" />
      <circle cx="12.5" cy="10" r=".9" fill="currentColor" />
      <circle cx="7.5" cy="14.5" r=".9" fill="currentColor" />
      <circle cx="12.5" cy="14.5" r=".9" fill="currentColor" />
    </>
  ),
};

export type NomeDoIcone = keyof typeof desenhos;

export function Icone({ nome, className = "size-5" }: { nome: NomeDoIcone; className?: string }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      {desenhos[nome]}
    </svg>
  );
}
