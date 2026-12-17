import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { DIAS_DE_TESTE, ENDERECO_DOS_TERMOS } from "@/casos-de-uso/cadastro";
import { TAMANHO_MINIMO_DA_SENHA } from "@/casos-de-uso/usuarios";
import { Campo } from "@/componentes/campo";
import { link } from "@/componentes/estilos";
import { Formulario } from "@/componentes/formulario";
import { TelaDeAcesso } from "@/componentes/tela-de-acesso";
import { contexto } from "@/servidor/contexto";
import { CAMPO_CARIMBO, CAMPO_ISCA, carimboDeAgora } from "@/servidor/prova-de-pessoa";
import { usuarioAtual } from "@/servidor/sessao";
import { acaoCriarConta } from "./acoes";

export const metadata: Metadata = { title: "Criar conta" };

// o carimbo do formulário é do momento da visita: nada de página gerada no build
export const dynamic = "force-dynamic";

export default async function PaginaCriarConta() {
  if (!contexto().cadastroPublico) notFound();
  if (await usuarioAtual()) redirect("/");
  return (
    <TelaDeAcesso
      titulo="Criar conta"
      descricao={`${DIAS_DE_TESTE} dias de Teste grátis, sem cartão. Você vira o Administrador da sua organização.`}
    >
      <Formulario acao={acaoCriarConta} enviar="Criar conta">
        <input type="hidden" name={CAMPO_CARIMBO} value={carimboDeAgora()} />
        {/* isca para robôs: fora da tela, da leitura e do Tab; pessoas nunca a preenchem */}
        <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
          <label htmlFor={CAMPO_ISCA}>Deixe em branco</label>
          <input id={CAMPO_ISCA} name={CAMPO_ISCA} type="text" tabIndex={-1} autoComplete="off" />
        </div>
        <Campo nome="organizacao" titulo="Nome da organização" required maxLength={200} autoComplete="organization" />
        <Campo nome="nome" titulo="Seu nome" required maxLength={200} autoComplete="name" />
        <Campo nome="email" titulo="Seu e-mail" type="email" required autoComplete="email" />
        <Campo
          nome="senha"
          titulo="Senha"
          type="password"
          autoComplete="new-password"
          minLength={TAMANHO_MINIMO_DA_SENHA}
          required
          dica={`Pelo menos ${TAMANHO_MINIMO_DA_SENHA} caracteres.`}
        />
        <Campo nome="confirmacao" titulo="Repita a senha" type="password" autoComplete="new-password" required />
        <label className="flex min-h-11 items-start gap-2 text-sm sm:min-h-6">
          <input type="checkbox" name="termos" value="sim" required className="mt-0.5" />
          <span>
            Li e aceito os{" "}
            <a href={ENDERECO_DOS_TERMOS} target="_blank" rel="noreferrer" className={link}>
              Termos de uso
            </a>
          </span>
        </label>
      </Formulario>
      <p className="mt-5 text-sm">
        Já tem conta?{" "}
        <Link href="/entrar" className={link}>
          Entre
        </Link>
      </p>
    </TelaDeAcesso>
  );
}
