import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { link } from "@/componentes/estilos";
import { TelaDeAcesso } from "@/componentes/tela-de-acesso";
import { usuarioAtual } from "@/servidor/sessao";
import { FormularioDeLogin } from "./formulario";

export const metadata: Metadata = { title: "Entrar" };

export default async function PaginaDeLogin({
  searchParams,
}: {
  searchParams: Promise<{ senha?: string }>;
}) {
  if (await usuarioAtual()) redirect("/");
  const { senha } = await searchParams;

  return (
    <TelaDeAcesso titulo="Entrar" descricao="Chamados, Sprints e o andamento dos seus Projetos.">
      {senha === "definida" && (
        <p role="status" className="mb-4 rounded-lg bg-sucesso-fundo px-3 py-2 text-sm text-sucesso">
          Senha salva. Entre com ela.
        </p>
      )}
      <FormularioDeLogin />
      <p className="mt-5 text-sm">
        <Link href="/esqueci-senha" className={link}>
          Esqueci minha senha
        </Link>
      </p>
      <p className="mt-2 text-sm">
        Não tem conta?{" "}
        <Link href="/abrir-chamado" className={link}>
          Abra um Chamado sem entrar
        </Link>
      </p>
    </TelaDeAcesso>
  );
}
