import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { botaoDeAcao, botaoSecundario, link } from "@/componentes/estilos";
import { TelaDeAcesso } from "@/componentes/tela-de-acesso";
import { pessoasDaDemo } from "@/casos-de-uso/demo";
import { FaixaDaDemo } from "@/componentes/faixa-da-demo";
import { nomeDoPapel } from "@/componentes/papeis";
import { contexto } from "@/servidor/contexto";
import { usaKeycloak } from "@/servidor/keycloak";
import { usuarioAtual } from "@/servidor/sessao";
import { acaoEntrarNaDemo, acaoEntrarPeloKeycloak, acaoSair } from "./acoes";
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

  const ctx = contexto();
  if (ctx.modoDemo) {
    const pessoas = await pessoasDaDemo(ctx);
    return (
      <>
        <FaixaDaDemo />
        <TelaDeAcesso titulo="Demonstração" descricao="Escolha um papel e entre sem senha. Pode mexer à vontade.">
          <div className="flex flex-col gap-3">
            {pessoas.map((pessoa, i) => (
              <form key={pessoa.papel} action={acaoEntrarNaDemo}>
                <input type="hidden" name="papel" value={pessoa.papel} />
                <button type="submit" className={`w-full ${i === 0 ? botaoDeAcao : botaoSecundario}`}>
                  Entrar como {nomeDoPapel[pessoa.papel]}: {pessoa.nome}
                </button>
              </form>
            ))}
          </div>
          <p className="mt-5 text-sm">
            Para ver o lado de quem pede:{" "}
            <Link href="/abrir-chamado" className={link}>
              abra um Chamado sem entrar
            </Link>
          </p>
        </TelaDeAcesso>
      </>
    );
  }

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
      {ctx.cadastroPublico ? (
        <p className="mt-2 text-sm">
          Não tem conta?{" "}
          <Link href="/criar-conta" className={link}>
            Crie a sua, com Teste grátis
          </Link>
        </p>
      ) : (
        // com várias Organizações, o formulário público de cada uma fica em /o/<slug>/abrir-chamado
        <p className={`mt-2 text-sm ${usaKeycloak() ? "text-center" : ""}`}>
          Não tem conta?{" "}
          <Link href="/abrir-chamado" className={link}>
            Abra um Chamado sem entrar
          </Link>
        </p>
      )}
    </TelaDeAcesso>
  );
}
