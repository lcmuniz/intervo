import { rodarAutomacoes } from "../src/casos-de-uso/automacoes";
import { contexto } from "../src/servidor/contexto";

// Roda as Automações ligadas nos Projetos ativos. Agende de hora em hora no cron do host; veja o README.
const ctx = contexto();
try {
  const { lembretesDeHomologacao } = await rodarAutomacoes(ctx);
  console.log(`Automações: ${lembretesDeHomologacao} lembrete(s) de homologação.`);
} finally {
  await ctx.db.$client.end();
}
