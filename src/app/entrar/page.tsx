import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { botaoDeAcao, botaoSecundario, link } from "@/componentes/estilos";
import { TelaDeAcesso } from "@/componentes/tela-de-acesso";
import { usaKeycloak } from "@/servidor/keycloak";
import { usuarioAtual } from "@/servidor/sessao";
import { acaoEntrarPeloKeycloak, acaoSair } from "./acoes";
import { FormularioDeLogin } from "./formulario";

export const metadata: Metadata = { title: "Entrar" };

const erros: Record<string, string> = {
  keycloak: "Não foi possível entrar com a conta institucional. Tente de novo em instantes.",
  "sem-acesso": "Sua conta institucional não tem acesso ao Intervo. Peça a um Administrador o cadastro com o mesmo e-mail.",
  "email-nao-verificado": "O e-mail da sua conta institucional ainda não foi verificado. Verifique-o e entre de novo.",
};

export default async function PaginaDeLogin({
  searchParams,
}: {
  searchParams: Promise<{ senha?: string; erro?: string }>;
}) {
  if (await usuarioAtual()) redirect("/");
  const { senha, erro = "" } = await searchParams;

  return (
    <TelaDeAcesso titulo="Entrar" descricao="Chamados, Sprints e o andamento dos seus Projetos.">
      {senha === "definida" && (
        <p role="status" className="mb-4 rounded-lg bg-sucesso-fundo px-3 py-2 text-sm text-sucesso">
          Senha salva. Entre com ela.
        </p>
      )}
      {usaKeycloak() ? (
        <div className="mb-4">
          {Object.hasOwn(erros, erro) && (
            <p role="alert" className="mb-4 rounded-lg bg-erro-fundo px-3 py-2 text-sm text-erro">
              {erros[erro]}
            </p>
          )}
          {/* com a sessão aberta no Keycloak, entrar de novo só repetiria a recusa */}
          {erro === "sem-acesso" ? (
            <form action={acaoSair}>
              <button type="submit" className={`w-full ${botaoSecundario}`}>
                Usar outra conta
              </button>
            </form>
          ) : (
            <form action={acaoEntrarPeloKeycloak}>
              <button type="submit" className={`w-full ${botaoDeAcao}`}>
                Entrar com a conta institucional
              </button>
            </form>
          )}
        </div>
      ) : (
        <>
          <FormularioDeLogin />
          <p className="mt-5 text-sm">
            <Link href="/esqueci-senha" className={link}>
              Esqueci minha senha
            </Link>
          </p>
        </>
      )}
      <p className={`mt-2 text-sm ${usaKeycloak() ? "text-center" : ""}`}>
        Não tem conta?{" "}
        <Link href="/abrir-chamado" className={link}>
          Abra um Chamado sem entrar
        </Link>
      </p>
    </TelaDeAcesso>
  );
}
