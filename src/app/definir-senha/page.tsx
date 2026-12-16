import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { emailDoLinkDeSenha, TAMANHO_MINIMO_DA_SENHA } from "@/casos-de-uso/usuarios";
import { Campo } from "@/componentes/campo";
import { Formulario } from "@/componentes/formulario";
import { TelaDeAcesso } from "@/componentes/tela-de-acesso";
import { contexto } from "@/servidor/contexto";
import { usaKeycloak } from "@/servidor/keycloak";
import { acaoDefinirSenha } from "./acoes";

// o token está no endereço: não deve vazar para outros sites pelo cabeçalho Referer
export const metadata: Metadata = { title: "Definir senha", referrer: "no-referrer" };

export default async function PaginaDefinirSenha({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  if (usaKeycloak()) redirect("/entrar");
  const { token = "" } = await searchParams;
  const email = await emailDoLinkDeSenha(contexto(), token);

  return (
    <TelaDeAcesso titulo="Definir senha" descricao="Escolha a senha que você vai usar para entrar.">
      <Formulario acao={acaoDefinirSenha} enviar="Salvar senha">
        <input type="hidden" name="token" value={token} />
        {email && (
          <Campo nome="email" titulo="E-mail" type="email" autoComplete="username" value={email} readOnly />
        )}
        <Campo
          nome="senha"
          titulo="Nova senha"
          type="password"
          autoComplete="new-password"
          minLength={TAMANHO_MINIMO_DA_SENHA}
          required
          dica={`Pelo menos ${TAMANHO_MINIMO_DA_SENHA} caracteres.`}
        />
        <Campo
          nome="confirmacao"
          titulo="Repita a senha"
          type="password"
          autoComplete="new-password"
          required
        />
      </Formulario>
    </TelaDeAcesso>
  );
}
