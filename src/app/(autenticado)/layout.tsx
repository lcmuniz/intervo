import Link from "next/link";
import { acaoSair } from "@/app/entrar/acoes";
import { ehGestor } from "@/casos-de-uso/acesso";
import { contarNotificacoesNaoLidas } from "@/casos-de-uso/notificacoes";
import { diasRestantesDoTeste } from "@/casos-de-uso/teste-gratis";
import { situacaoParaOAdministrador } from "@/casos-de-uso/assinatura";
import { listarChamadosAguardandoTriagem } from "@/casos-de-uso/triagem";
import { Suspense } from "react";
import { AjudaDaTela } from "@/componentes/ajuda-da-tela";
import { Avatar } from "@/componentes/avatar";
import { BuscaGlobal } from "@/componentes/busca-global";
import { Icone } from "@/componentes/icones";
import { Logo } from "@/componentes/logo";
import { NavegacaoPrincipal } from "@/componentes/navegacao";
import { nomeDoPapel } from "@/componentes/papeis";
import { FaixaDaDemo } from "@/componentes/faixa-da-demo";
import { contexto } from "@/servidor/contexto";
import { exigirUsuarioDaAssinatura } from "@/servidor/sessao";

export default async function LayoutAutenticado({
  children,
}: {
  children: React.ReactNode;
}) {
  const usuario = await exigirUsuarioDaAssinatura();
  // Organização suspensa: o Administrador só vê a tela da Assinatura, sem navegação
  if (usuario.suspensa) {
    return (
      <main id="conteudo" className="mx-auto w-full max-w-[60rem] flex-1 px-4 py-6 sm:px-6 lg:py-8">
        <div className="mb-6 flex items-center justify-between gap-4">
          <span translate="no" className="flex items-center gap-2.5 text-xl font-bold tracking-tight">
            <Logo />
            Intervo
          </span>
          <form action={acaoSair}>
            <button type="submit" className="inline-flex min-h-11 items-center gap-2 text-sm font-medium">
              <Icone nome="sair" />
              Sair
            </button>
          </form>
        </div>
        {children}
      </main>
    );
  }
  const ehAdministrador = usuario.papel === "administrador";
  const ctx = contexto();
  // a fila da Triagem e o sininho de Notificações ficam à vista de qualquer tela
  const [aguardando, naoLidas, diasDoTeste, situacao] = await Promise.all([
    ehGestor(usuario.papel)
      ? listarChamadosAguardandoTriagem(ctx, usuario).then((lista) => lista.length)
      : Promise.resolve(0),
    contarNotificacoesNaoLidas(ctx, usuario),
    diasRestantesDoTeste(ctx, usuario),
    situacaoParaOAdministrador(ctx, usuario),
  ]);

  return (
    <div className="flex min-h-full flex-1 flex-col lg:flex-row">
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-20 focus:rounded-lg focus:bg-papel focus:px-4 focus:py-2 focus:font-semibold"
      >
        Ir para o conteúdo
      </a>
      {/* barra lateral fixa a partir de 1024px; no celular, faixa no topo */}
      <header className="flex flex-wrap items-center gap-x-4 gap-y-2 bg-tinta px-4 py-3 text-white lg:sticky lg:top-0 lg:h-dvh lg:w-60 lg:shrink-0 lg:flex-col lg:flex-nowrap lg:items-stretch lg:gap-6 lg:px-3 lg:py-5">
        <span translate="no" className="flex items-center gap-2.5 px-3 text-xl font-bold tracking-tight">
          <Logo claro />
          Intervo
        </span>
        <div className="order-last w-full lg:order-none">
          {/* useSearchParams pede Suspense para não tirar a página da renderização estática */}
          <Suspense>
            <BuscaGlobal />
          </Suspense>
        </div>
        <div className="order-last w-full lg:order-none lg:flex-1">
          <NavegacaoPrincipal
            links={[
              { titulo: "Projetos", href: "/", icone: "projetos" },
              {
                titulo: "Notificações",
                href: "/notificacoes",
                icone: "notificacoes",
                contagem: naoLidas,
              },
              ...(ehGestor(usuario.papel)
                ? [
                    { titulo: "Painel", href: "/painel", icone: "painel" as const },
                    {
                      titulo: "Triagem",
                      href: "/triagem",
                      icone: "triagem" as const,
                      contagem: aguardando,
                    },
                  ]
                : []),
              ...(ehAdministrador
                ? [{ titulo: "Usuários", href: "/usuarios", icone: "usuarios" as const }]
                : []),
              ...(situacao && situacao !== "dedicada"
                ? [{ titulo: "Assinatura", href: "/assinatura", icone: "configuracoes" as const }]
                : []),
            ]}
          />
        </div>
        <AjudaDaTela
          papel={usuario.papel}
          className="inline-flex min-h-11 items-center gap-2.5 rounded-lg px-3 text-sm font-medium text-white/80 transition-colors duration-150 hover:bg-white/10 hover:text-white focus-visible:outline-white motion-reduce:transition-none"
        />
        <div className="ml-auto flex items-center gap-2.5 lg:ml-0 lg:flex-wrap lg:border-t lg:border-white/15 lg:px-1 lg:pt-4">
          <Link
            href="/conta"
            className="flex min-h-11 min-w-0 flex-1 items-center gap-2.5 rounded-lg px-1 transition-colors duration-150 hover:bg-white/10 focus-visible:outline-white motion-reduce:transition-none"
          >
            <Avatar nome={usuario.nome} className="size-9 text-sm" />
            <span className="min-w-0 flex-1 text-sm leading-tight">
              <span className="sr-only">Minha conta: </span>
              <span className="block truncate font-semibold">{usuario.nome}</span>
              <span className="block truncate text-white/75">{nomeDoPapel[usuario.papel]}</span>
            </span>
          </Link>
          <form action={acaoSair} className="lg:w-full">
            <button
              type="submit"
              className="inline-flex min-h-11 items-center gap-2.5 rounded-lg px-2.5 text-sm font-medium text-white/80 lg:w-full transition-colors duration-150 hover:bg-white/10 hover:text-white focus-visible:outline-white motion-reduce:transition-none"
            >
              <Icone nome="sair" />
              <span className="sr-only sm:not-sr-only">Sair</span>
            </button>
          </form>
        </div>
      </header>
      <main id="conteudo" className="mx-auto w-full max-w-[75rem] min-w-0 flex-1 px-4 py-6 sm:px-6 lg:py-8">
        <FaixaDaDemo className="mb-6 rounded-lg" />
        {diasDoTeste !== null && (
          <p role="status" className="mb-6 rounded-lg bg-tinta px-4 py-2 text-center text-sm font-medium text-white">
            Teste grátis: {diasDoTeste === 0 ? "termina hoje" : diasDoTeste === 1 ? "falta 1 dia" : `faltam ${diasDoTeste} dias`}.{" "}
            <Link href="/assinatura" className="underline">
              Assinar
            </Link>
          </p>
        )}
        {situacao === "inadimplente" && (
          <p role="alert" className="mb-6 rounded-lg bg-erro-fundo px-4 py-2 text-center text-sm font-medium text-erro">
            A fatura da Assinatura venceu. Pague em até 7 dias para não ter o acesso suspenso.{" "}
            <Link href="/assinatura" className="underline">
              Ver fatura
            </Link>
          </p>
        )}
        {children}
      </main>
    </div>
  );
}
