import { entregarWebhooks } from "../src/casos-de-uso/webhooks-de-saida";
import { contexto } from "../src/servidor/contexto";

// Envia as Entregas pendentes dos Webhooks de saída e agenda novas tentativas. Agende a cada minuto no cron do host; veja o README.
const ctx = contexto();
try {
  const { entregues, falhas } = await entregarWebhooks(ctx);
  console.log(`Webhooks de saída: ${entregues} entregue(s), ${falhas} falha(s).`);
} finally {
  await ctx.db.$client.end();
}
