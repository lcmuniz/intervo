import { nomeDoStatus, statusDoChamado, type StatusDoChamado } from "@/casos-de-uso/derivacao";

/**
 * Cada status tem cor, forma e nome: nenhum dos três carrega a informação sozinho.
 * As formas são as paradas do percurso (ver Percurso), em miniatura.
 */
const aparencia: Record<StatusDoChamado, { selo: string; marcador: string }> = {
  recebido: { selo: "bg-info-fundo text-info", marcador: "text-info" },
  aberto: { selo: "bg-suave text-apoio", marcador: "text-apoio" },
  em_analise: { selo: "bg-aviso-fundo text-aviso", marcador: "text-aviso" },
  planejado: { selo: "bg-info-fundo text-info", marcador: "text-info" },
  em_desenvolvimento: { selo: "bg-andamento-fundo text-teal-escuro", marcador: "text-teal-escuro" },
  em_homologacao: { selo: "bg-acao-fundo text-acao-escura", marcador: "text-acao" },
  concluido: { selo: "bg-sucesso-fundo text-sucesso", marcador: "text-sucesso" },
  recusado: { selo: "bg-erro-fundo text-erro", marcador: "text-erro" },
  cancelado: { selo: "bg-suave text-apoio", marcador: "text-apoio" },
};

const formas: Record<StatusDoChamado, React.ReactNode> = {
  // contorno tracejado: ainda nem entrou no percurso
  recebido: (
    <circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray="3 2" />
  ),
  aberto: <circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" strokeWidth="2" />,
  em_analise: (
    <>
      <circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M8 2a6 6 0 0 1 0 12z" fill="currentColor" />
    </>
  ),
  planejado: (
    <>
      <circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" strokeWidth="2" />
      <circle cx="8" cy="8" r="2.5" fill="currentColor" />
    </>
  ),
  em_desenvolvimento: (
    <>
      <circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M6.3 4.9v6.2L11.3 8z" fill="currentColor" />
    </>
  ),
  // o visto ainda sem preenchimento: feito, à espera do aceite
  em_homologacao: (
    <>
      <circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M5.3 8.2l1.9 1.9 3.5-3.9" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  concluido: (
    <>
      <circle cx="8" cy="8" r="7" fill="currentColor" />
      <path d="M4.8 8.2l2.2 2.2 4.2-4.6" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  recusado: (
    <>
      <circle cx="8" cy="8" r="7" fill="currentColor" />
      <path d="M4.5 8h7" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
    </>
  ),
  cancelado: (
    <>
      <circle cx="8" cy="8" r="7" fill="currentColor" />
      <path d="M5.4 5.4l5.2 5.2M10.6 5.4l-5.2 5.2" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
    </>
  ),
};

/** Só a forma. Decorativa: o nome do status vem sempre em texto ao lado. */
export function MarcadorDeStatus({ status, className = "" }: { status: StatusDoChamado; className?: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden="true"
      className={`size-4 shrink-0 ${aparencia[status].marcador} ${className}`}
    >
      {formas[status]}
    </svg>
  );
}

export function SeloDeStatus({ status }: { status: StatusDoChamado }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${aparencia[status].selo}`}
    >
      <MarcadorDeStatus status={status} className="size-3.5" />
      {nomeDoStatus[status]}
    </span>
  );
}

const tons = {
  neutro: "bg-suave text-apoio",
  aviso: "bg-aviso-fundo text-aviso",
  info: "bg-info-fundo text-info",
  andamento: "bg-andamento-fundo text-teal-escuro",
  acao: "bg-acao-fundo text-acao-escura",
  sucesso: "bg-sucesso-fundo text-sucesso",
  erro: "bg-erro-fundo text-erro",
};

/** Selo genérico, para situação de Sprint, de usuário, de Item e afins. */
export function Selo({ tom = "neutro", children }: { tom?: keyof typeof tons; children: React.ReactNode }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${tons[tom]}`}
    >
      {children}
    </span>
  );
}

// Recusado e Cancelado não são paradas: são desvios para fora do percurso.
// Recebido vem antes dele: o Chamado externo só entra no percurso com o Repasse.
const paradas: StatusDoChamado[] = statusDoChamado.filter(
  (status) => status !== "recusado" && status !== "cancelado" && status !== "recebido",
);

/**
 * O percurso do Chamado, de Aberto a Concluído. Paradas já passadas ficam
 * preenchidas, a atual é maior, as futuras são contornos ligados por tracejado.
 * Na vertical no celular, na horizontal a partir de 640px.
 */
export function Percurso({
  status,
  datas = {},
}: {
  status: StatusDoChamado;
  /** Quando o Chamado chegou a cada parada, já formatado. Só as paradas alcançadas aparecem. */
  datas?: Partial<Record<StatusDoChamado, string>>;
}) {
  const atual = paradas.indexOf(status);
  if (atual === -1) return null;

  return (
    <ol
      aria-label={`Status do chamado: ${nomeDoStatus[status]}`}
      className="flex flex-col sm:flex-row"
    >
      {paradas.map((parada, indice) => {
        const passada = indice < atual;
        const ehAtual = indice === atual;
        const ultima = indice === paradas.length - 1;
        const data = indice <= atual ? datas[parada] : undefined;
        return (
          <li
            key={parada}
            aria-current={ehAtual ? "step" : undefined}
            className={`flex gap-3 sm:flex-col sm:gap-2 ${ultima ? "" : "sm:flex-1"}`}
          >
            <div className="flex flex-col items-center sm:flex-row">
              <span className="flex size-6 shrink-0 items-center justify-center">
                <span
                  className={
                    ehAtual
                      ? "size-5 rounded-full bg-teal-escuro ring-4 ring-andamento-fundo"
                      : passada
                        ? "size-3 rounded-full bg-teal"
                        : "size-3 rounded-full border-2 border-linha bg-papel"
                  }
                />
              </span>
              {!ultima && (
                <span
                  className={`min-h-5 flex-1 border-l-2 sm:min-h-0 sm:flex-1 sm:border-t-2 sm:border-l-0 ${
                    passada ? "border-teal" : "border-dashed border-linha"
                  }`}
                />
              )}
            </div>
            <span className="pt-0.5 pb-1 text-sm sm:pt-0 sm:pr-3 sm:pb-0">
              <span
                className={
                  ehAtual ? "font-bold text-tinta" : passada ? "font-medium text-tinta" : "text-apoio"
                }
              >
                {nomeDoStatus[parada]}
              </span>
              {passada && <span className="sr-only"> (etapa concluída)</span>}
              {ehAtual && <span className="sr-only"> (etapa atual)</span>}
              {data && <span className="block text-apoio tabular-nums">{data}</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
