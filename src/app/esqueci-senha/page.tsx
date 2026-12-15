import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Campo } from "@/componentes/campo";
import { link } from "@/componentes/estilos";
import { Formulario } from "@/componentes/formulario";
import { TelaDeAcesso } from "@/componentes/tela-de-acesso";
import { usaKeycloak } from "@/servidor/keycloak";
import { acaoPedirRedefinicao } from "./acoes";

export const metadata: Metadata = { title: "Esqueci minha senha" };

export default async function PaginaEsqueciSenha() {
  // a configuração é do servidor em execução, não a de quando a página foi compilada
  await connection();
  if (usaKeycloak()) redirect("/entrar");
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
