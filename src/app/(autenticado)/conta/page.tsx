import type { Metadata } from "next";
import { TAMANHO_MINIMO_DA_SENHA } from "@/casos-de-uso/usuarios";
import { Campo } from "@/componentes/campo";
import { tituloDeSecao } from "@/componentes/estilos";
import { Formulario } from "@/componentes/formulario";
import { CabecalhoDePagina } from "@/componentes/pagina";
import { nomeDoPapel } from "@/componentes/papeis";
import { exigirUsuario } from "@/servidor/sessao";
import { acaoAlterarMeuNome, acaoTrocarMinhaSenha } from "./acoes";

export const metadata: Metadata = { title: "Minha conta" };

export default async function PaginaMinhaConta() {
  const usuario = await exigirUsuario();

  return (
    <div className="mx-auto max-w-2xl">
      <CabecalhoDePagina
        titulo="Minha conta"
        descricao={`${usuario.email} · @${usuario.username} · ${nomeDoPapel[usuario.papel]}. Para mudar e-mail, username ou papel, fale com um Administrador.`}
      />

      <section aria-labelledby="secao-nome" className="mt-8">
        <h2 id="secao-nome" className={tituloDeSecao}>
          Nome
        </h2>
        <div className="mt-3">
          <Formulario acao={acaoAlterarMeuNome} enviar="Salvar nome" limparAoConcluir={false}>
            <Campo
              nome="nome"
              titulo="Nome de exibição"
              required
              maxLength={200}
              defaultValue={usuario.nome}
              dica="Aparece nos comentários, na Linha do tempo e nas atribuições."
            />
          </Formulario>
        </div>
      </section>

      <section aria-labelledby="secao-senha" className="mt-10">
        <h2 id="secao-senha" className={tituloDeSecao}>
          Senha
        </h2>
        <div className="mt-3">
          <Formulario acao={acaoTrocarMinhaSenha} enviar="Trocar senha">
            <Campo
              nome="senhaAtual"
              titulo="Senha atual"
              type="password"
              autoComplete="current-password"
              required
            />
            <Campo
              nome="novaSenha"
              titulo="Nova senha"
              type="password"
              autoComplete="new-password"
              minLength={TAMANHO_MINIMO_DA_SENHA}
              required
              dica={`Pelo menos ${TAMANHO_MINIMO_DA_SENHA} caracteres. As suas outras sessões serão encerradas.`}
            />
            <Campo
              nome="confirmacao"
              titulo="Repita a nova senha"
              type="password"
              autoComplete="new-password"
              required
            />
          </Formulario>
        </div>
      </section>
    </div>
  );
}
