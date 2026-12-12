import { nomeDoStatus, statusDoChamado, type StatusDoChamado } from "@/casos-de-uso/derivacao";

// Preenchimento de cada status na barra, na mesma cor do marcador.
const preenchimento: Record<StatusDoChamado, string> = {
  recebido: "bg-info",
  aberto: "bg-apoio",
  em_analise: "bg-aviso",
  planejado: "bg-info",
  em_desenvolvimento: "bg-teal",
  em_homologacao: "bg-acao",
  concluido: "bg-sucesso",
  recusado: "bg-erro",
  cancelado: "bg-linha",
};

export type Contagem = Record<StatusDoChamado, number>;

export const contarPorStatus = (chamados: { status: StatusDoChamado }[]): Contagem => {
  const contagem = Object.fromEntries(statusDoChamado.map((status) => [status, 0])) as Contagem;
  for (const chamado of chamados) contagem[chamado.status]++;
  return contagem;
};

/**
 * Barra empilhada com a parte de cada status no total de Chamados.
 * É um resumo visual: os números exatos vêm em texto junto dela.
 */
export function BarraDeStatus({ contagem }: { contagem: Contagem }) {
  const total = statusDoChamado.reduce((soma, status) => soma + contagem[status], 0);
  if (total === 0) return <div className="h-2 rounded-full bg-suave" />;
  const descricao = statusDoChamado
    .filter((status) => contagem[status] > 0)
    .map((status) => `${contagem[status]} ${nomeDoStatus[status]}`)
    .join(", ");
  return (
    <div role="img" aria-label={`Chamados por status: ${descricao}`} className="flex h-2 gap-0.5 overflow-hidden rounded-full">
      {statusDoChamado
        .filter((status) => contagem[status] > 0)
        .map((status) => (
          <span
            key={status}
            title={`${contagem[status]} ${nomeDoStatus[status]}`}
            className={preenchimento[status]}
            style={{ flexGrow: contagem[status] }}
          />
        ))}
    </div>
  );
}
