import Link from "next/link";
import type { StatusDoChamado } from "@/casos-de-uso/derivacao";
import type { TipoDeChamado, Urgencia } from "@/db/esquema";
import { dataEHora, dia, nomeDaUrgencia, nomeDoTipo } from "./chamados";
import { MarcadorDeStatus, Selo, SeloDeStatus } from "./status";

/** A Previsão já passou e o Chamado ainda não foi concluído. `hoje` e `previsao` no formato AAAA-MM-DD. */
export const previsaoVencida = (status: StatusDoChamado, previsao: string | null | undefined, hoje: string) =>
  Boolean(previsao) && previsao! < hoje && status !== "concluido" && status !== "recusado" && status !== "cancelado";

/**
 * Um Chamado em uma lista: marcador, título e uma frase de metadados à esquerda;
 * status e Previsão à direita. O mesmo desenho em qualquer largura, sem tabela.
 */
export function LinhaDeChamado({
  href,
  chamado,
  projeto,
  selo,
  hoje,
}: {
  href: string;
  chamado: {
    numero: number;
    titulo: string;
    tipo: TipoDeChamado;
    urgencia: Urgencia;
    status: StatusDoChamado;
    solicitante: string;
    abertoEm: Date;
    previsao?: string | null;
    /** Dias sem mudança de status além do limite do Projeto; null se não está parado. */
    paradoHaDias?: number | null;
    /** O que as Metas de atendimento dizem do Chamado; null sem meta aplicável. */
    prazo?: "dentro" | "fora" | null;
    /** Meta em aberto perto do prazo, só para o Time. */
    alertaDeMeta?: "perto" | "estourada" | null;
  };
  /** Nome do Projeto, nas listas que juntam vários. */
  projeto?: string;
  /** Substitui o selo de status onde ele não distingue as linhas, como na Triagem. */
  selo?: React.ReactNode;
  /** Data de hoje (AAAA-MM-DD), para apontar Previsão vencida. */
  hoje?: string;
}) {
  // sem Previsão a mostrar: o trabalho já terminou ou não vai acontecer
  const encerrado =
    chamado.status === "concluido" ||
    chamado.status === "recusado" ||
    chamado.status === "cancelado" ||
    chamado.status === "em_homologacao";
  return (
    <li className="flex items-start gap-3 px-4 py-3 sm:px-5">
      <MarcadorDeStatus status={chamado.status} className="mt-1" />
      <div className="flex min-w-0 flex-1 flex-wrap items-start justify-between gap-x-6 gap-y-2">
        <div className="min-w-0 sm:flex-1">
          <Link
            href={href}
            className="font-semibold break-words text-tinta underline decoration-transparent decoration-2 underline-offset-2 transition-colors duration-150 hover:decoration-teal-escuro motion-reduce:transition-none"
          >
            <span className="mr-1.5 font-mono text-apoio tabular-nums">#{chamado.numero}</span>
            {chamado.titulo}
          </Link>
          <p className="mt-1 text-sm text-apoio">
            {projeto && <span className="font-medium text-tinta">{projeto}. </span>}
            {nomeDoTipo[chamado.tipo]}, urgência {nomeDaUrgencia[chamado.urgencia].toLowerCase()}. Aberto
            por {chamado.solicitante} em{" "}
            <span className="tabular-nums">{dataEHora(chamado.abertoEm)}</span>.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 sm:flex-col sm:items-end">
          {selo ?? <SeloDeStatus status={chamado.status} />}
          {chamado.status === "em_homologacao" && (
            <p className="text-sm text-apoio">Aguarda o aceite</p>
          )}
          {chamado.previsao !== undefined && !encerrado && (
            <p className="text-sm text-apoio">
              {chamado.previsao ? (
                <>
                  Previsão{" "}
                  <span className="font-semibold text-tinta tabular-nums">{dia(chamado.previsao)}</span>
                </>
              ) : (
                "Sem previsão"
              )}
            </p>
          )}
          {chamado.paradoHaDias != null && (
            <Selo tom="aviso">
              Parado há {chamado.paradoHaDias} {chamado.paradoHaDias === 1 ? "dia" : "dias"}
            </Selo>
          )}
          {chamado.prazo === "fora" && <Selo tom="erro">Fora do prazo</Selo>}
          {chamado.alertaDeMeta === "perto" && <Selo tom="aviso">Meta perto do prazo</Selo>}
          {hoje && previsaoVencida(chamado.status, chamado.previsao, hoje) && (
            <Selo tom="aviso">Previsão vencida</Selo>
          )}
        </div>
      </div>
    </li>
  );
}

export const listaDeLinhas = "divide-y divide-linha overflow-hidden rounded-xl border border-linha bg-papel";
