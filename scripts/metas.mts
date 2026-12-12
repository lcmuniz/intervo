import { avisarMetasDeAtendimento } from "../src/casos-de-uso/metas";
import { contexto } from "../src/servidor/contexto";

// Avisa os Gerentes dos Chamados perto da Meta de atendimento ou com ela estourada. Agende no cron do host; veja o README.
const ctx = contexto();
try {
  const avisos = await avisarMetasDeAtendimento(ctx);
  console.log(`Metas de atendimento: ${avisos} aviso(s) gerado(s).`);
} finally {
  await ctx.db.$client.end();
}
