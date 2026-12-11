import type { StatusDoChamado } from "@/casos-de-uso/chamados";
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

export const nomeDoStatus: Record<StatusDoChamado, string> = {
  aberto: "Aberto",
  em_analise: "Em análise",
  planejado: "Planejado",
  em_desenvolvimento: "Em desenvolvimento",
  concluido: "Concluído",
  recusado: "Recusado",
};

const formato = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "America/Sao_Paulo",
});

export const dataEHora = (instante: Date) => formato.format(instante);

/** Um dia de calendário (AAAA-MM-DD) como DD/MM/AAAA. Sem Date: não há hora nem fuso para converter. */
export const dia = (data: string) => data.split("-").reverse().join("/");
