import { AjudaDaTela } from "./ajuda-da-tela";
import { Logo } from "./logo";
import { cartao } from "./estilos";

/** Moldura das telas de quem ainda não entrou: entrar, esqueci a senha, definir senha, Chamado externo. */
export function TelaDeAcesso({
  titulo,
  descricao,
  larga = false,
  children,
}: {
  titulo: string;
  descricao?: string;
  /** Para formulários maiores que o de login. */
  larga?: boolean;
  children: React.ReactNode;
}) {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-10">
      <div className={`w-full ${larga ? "max-w-2xl" : "max-w-sm"}`}>
        <p translate="no" className="mb-6 flex items-center gap-3 text-2xl font-bold tracking-tight text-teal-escuro">
          <Logo className="size-10" />
          Intervo
        </p>
        <div className={cartao}>
          <h1 className="text-xl font-bold tracking-tight">{titulo}</h1>
          {descricao && <p className="mt-1 text-sm text-pretty text-apoio">{descricao}</p>}
          <div className="mt-6">{children}</div>
        </div>
        <div className="mt-3">
          {/* quem está aqui ainda não entrou: vale o que serve a qualquer pessoa */}
          <AjudaDaTela
            papel="externo"
            className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-teal-escuro hover:underline"
          />
        </div>
      </div>
    </main>
  );
}
