import { enviarResumosDiarios } from "../src/casos-de-uso/resumo-diario";
import { contexto } from "../src/servidor/contexto";

// Envia o Resumo diário das notificações não lidas. Agende no cron do host; veja o README.
const ctx = contexto();
try {
  const enviados = await enviarResumosDiarios(ctx);
  console.log(`Resumo diário: ${enviados} e-mail(s) enviado(s).`);
} finally {
  await ctx.db.$client.end();
}
