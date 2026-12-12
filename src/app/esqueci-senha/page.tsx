import type { Metadata } from "next";
import Link from "next/link";
import { Campo } from "@/componentes/campo";
import { link } from "@/componentes/estilos";
import { Formulario } from "@/componentes/formulario";
import { TelaDeAcesso } from "@/componentes/tela-de-acesso";
import { acaoPedirRedefinicao } from "./acoes";

export const metadata: Metadata = { title: "Esqueci minha senha" };

export default function PaginaEsqueciSenha() {
  return (
    <TelaDeAcesso
      titulo="Esqueci minha senha"
      descricao="Informe seu e-mail e enviaremos um link para escolher uma nova senha."
    >
      <Formulario acao={acaoPedirRedefinicao} enviar="Enviar link">
        <Campo nome="email" titulo="E-mail" type="email" autoComplete="username" required />
      </Formulario>
      <p className="mt-5 text-sm">
        <Link href="/entrar" className={link}>
          Voltar para Entrar
        </Link>
      </p>
    </TelaDeAcesso>
  );
}
