import { receberWebhookDeGit, TAMANHO_MAXIMO_DO_WEBHOOK } from "@/casos-de-uso/integracao-git";
import { contexto } from "@/servidor/contexto";

const resposta = (mensagem: string, status: number) =>
  new Response(mensagem, { status, headers: { "content-type": "text/plain; charset=utf-8" } });

/** Webhook de pull requests do GitHub e de merge requests do GitLab; a autenticação é a assinatura. */
export async function POST(requisicao: Request, { params }: { params: Promise<{ projetoId: string }> }) {
  // GitHub e GitLab mandam Content-Length; sem ele, ou acima do limite, o corpo nem é lido
  const tamanho = Number(requisicao.headers.get("content-length"));
  if (!tamanho || tamanho > TAMANHO_MAXIMO_DO_WEBHOOK) return resposta("Corpo grande demais ou sem tamanho.", 413);
  const corpo = await requisicao.text();
  if (corpo.length > TAMANHO_MAXIMO_DO_WEBHOOK) return resposta("Corpo grande demais.", 413);

  const { status, mensagem } = await receberWebhookDeGit(contexto(), (await params).projetoId, requisicao.headers, corpo);
  return resposta(mensagem, status);
}
