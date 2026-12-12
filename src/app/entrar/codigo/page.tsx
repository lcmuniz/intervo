import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Campo } from "@/componentes/campo";
import { link } from "@/componentes/estilos";
import { Formulario } from "@/componentes/formulario";
import { TelaDeAcesso } from "@/componentes/tela-de-acesso";
import { tokenDaSessaoAtual, usuarioAtual } from "@/servidor/sessao";
import { acaoConfirmarCodigo } from "../acoes";

export const metadata: Metadata = { title: "Código de verificação" };

export default async function PaginaDoCodigo() {
  if (await usuarioAtual()) redirect("/");
  if (!(await tokenDaSessaoAtual())) redirect("/entrar");

  return (
    <TelaDeAcesso
      titulo="Código de verificação"
      descricao="Abra o aplicativo autenticador e informe o código de 6 dígitos do Intervo."
    >
      <Formulario acao={acaoConfirmarCodigo} enviar="Confirmar">
        <Campo
          nome="codigo"
          titulo="Código"
          required
          autoFocus
          autoComplete="one-time-code"
          spellCheck={false}
          dica="Sem o celular? Use um dos códigos de recuperação."
        />
      </Formulario>
      <p className="mt-5 text-sm">
        <Link href="/entrar" className={link}>
          Voltar ao login
        </Link>
      </p>
    </TelaDeAcesso>
  );
}
