import { receberWebhookDeGit } from "@/casos-de-uso/integracao-git";
import { contexto } from "@/servidor/contexto";

/** Webhook de pull requests do GitHub e de merge requests do GitLab; a autenticação é a assinatura. */
export async function POST(requisicao: Request, { params }: { params: Promise<{ projetoId: string }> }) {
  const { status, mensagem } = await receberWebhookDeGit(
    contexto(),
    (await params).projetoId,
    requisicao.headers,
    await requisicao.text(),
  );
  return new Response(mensagem, { status, headers: { "content-type": "text/plain; charset=utf-8" } });
}
