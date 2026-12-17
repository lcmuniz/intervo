import type { Metadata } from "next";
import Link from "next/link";
import { confirmarEmail } from "@/casos-de-uso/cadastro";
import { ErroDeNegocio } from "@/casos-de-uso/contexto";
import { link } from "@/componentes/estilos";
import { TelaDeAcesso } from "@/componentes/tela-de-acesso";
import { contexto } from "@/servidor/contexto";

// o token está no endereço: não deve vazar para outros sites pelo cabeçalho Referer
export const metadata: Metadata = { title: "Confirmar e-mail", referrer: "no-referrer" };

export default async function PaginaConfirmarEmail({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token = "" } = await searchParams;
  let erro = "";
  try {
    await confirmarEmail(contexto(), token);
  } catch (e) {
    if (!(e instanceof ErroDeNegocio)) throw e;
    erro = e.message;
  }
  return (
    <TelaDeAcesso titulo="Confirmar e-mail" descricao={erro || "E-mail confirmado. Já pode convidar a sua equipe."}>
      <Link href="/" className={link}>
        Ir para o Intervo
      </Link>
    </TelaDeAcesso>
  );
}
