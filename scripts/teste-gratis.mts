import { encerrarAssinaturasCanceladas, suspenderInadimplentes } from "../src/casos-de-uso/assinatura";
import { apagarOrganizacoesSuspensas } from "../src/casos-de-uso/exclusao";
import { encerrarTestes } from "../src/casos-de-uso/teste-gratis";
import { contexto } from "../src/servidor/contexto";

// Avisa do fim do Teste grátis, suspende as Organizações cujo teste venceu e as com fatura vencida há mais
// de 7 dias ou com Assinatura cancelada e período pago encerrado, e apaga as suspensas há mais de 90 dias
// (com aviso 7 dias antes). Agende no cron do host; veja o README.
const ctx = contexto();
try {
  const { avisadas, suspensas } = await encerrarTestes(ctx);
  console.log(`Teste grátis: ${avisadas} aviso(s) de fim próximo, ${suspensas} Organização(ões) suspensa(s).`);
  console.log(`Fatura vencida: ${await suspenderInadimplentes(ctx)} Organização(ões) suspensa(s).`);
  console.log(`Cancelamento: ${await encerrarAssinaturasCanceladas(ctx)} Organização(ões) suspensa(s).`);
  const exclusao = await apagarOrganizacoesSuspensas(ctx);
  console.log(`Exclusão: ${exclusao.avisadas} aviso(s), ${exclusao.apagadas} Organização(ões) apagada(s).`);
} finally {
  await ctx.db.$client.end();
}
