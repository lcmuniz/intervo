import type { TipoDeChamado, Urgencia } from "@/db/esquema";

export const nomeDoTipo: Record<TipoDeChamado, string> = {
  problema: "Problema",
  funcionalidade: "Funcionalidade",
};

export const nomeDaUrgencia: Record<Urgencia, string> = {
  baixa: "Baixa",
  media: "Média",
  alta: "Alta",
};

export { nomeDoStatus } from "@/casos-de-uso/derivacao";

const formato = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "America/Sao_Paulo",
});

export const dataEHora = (instante: Date) => formato.format(instante);

/** Um dia de calendário (AAAA-MM-DD) como DD/MM/AAAA. Sem Date: não há hora nem fuso para converter. */
export const dia = (data: string) => data.split("-").reverse().join("/");
