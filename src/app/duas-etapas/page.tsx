import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import QRCode from "qrcode";
import { prepararAtivacao, situacaoDasDuasEtapas } from "@/casos-de-uso/duas-etapas";
import { botaoSecundario, link } from "@/componentes/estilos";
import { TelaDeAcesso } from "@/componentes/tela-de-acesso";
import { contexto } from "@/servidor/contexto";
import { usuarioAtual } from "@/servidor/sessao";
import { acaoSair } from "../entrar/acoes";
import { Ativacao } from "./ativacao";

export const metadata: Metadata = { title: "Verificação em duas etapas" };

export default async function PaginaDeAtivacao() {
  const usuario = await usuarioAtual();
  if (!usuario) redirect("/entrar");
  const situacao = await situacaoDasDuasEtapas(contexto(), usuario);
  if (situacao.ativa) redirect("/conta");
  const { chave, uri } = await prepararAtivacao(contexto(), usuario);
  const qr = await QRCode.toDataURL(uri, { margin: 1, width: 192 });

  return (
    <TelaDeAcesso
      titulo="Verificação em duas etapas"
      descricao={
        situacao.obrigatoria
          ? "Para Administrador e Gerente ela é obrigatória: ative para continuar."
          : "Além da senha, o login pede um código do seu celular."
      }
    >
      <ol className="flex list-decimal flex-col gap-3 pl-5 text-sm">
        <li>Instale um aplicativo autenticador, como Google Authenticator, Microsoft Authenticator ou 1Password.</li>
        <li>
          No aplicativo, leia este QR code:
          {/* imagem gerada aqui mesmo, como data URL: nada sai para outro servidor */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qr} alt="QR code com a chave do Intervo" width={192} height={192} className="mt-2" />
          <span className="mt-2 block text-apoio">
            Ou digite a chave:{" "}
            <code translate="no" className="font-mono text-tinta">
              {chave.match(/.{1,4}/g)!.join(" ")}
            </code>
          </span>
        </li>
        <li>Informe o código de 6 dígitos que o aplicativo mostrar.</li>
      </ol>
      <div className="mt-5">
        <Ativacao />
      </div>
      <div className="mt-5 flex items-center gap-4 text-sm">
        {!situacao.obrigatoria && (
          <Link href="/conta" className={link}>
            Voltar a Minha conta
          </Link>
        )}
        <form action={acaoSair}>
          <button type="submit" className={botaoSecundario}>
            Sair
          </button>
        </form>
      </div>
    </TelaDeAcesso>
  );
}
