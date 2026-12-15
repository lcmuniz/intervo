import type { Metadata } from "next";
import { ehDoTime } from "@/casos-de-uso/acesso";
import { situacaoDasDuasEtapas } from "@/casos-de-uso/duas-etapas";
import { obterResumoDiario } from "@/casos-de-uso/resumo-diario";
import { listarTokensDeApi } from "@/casos-de-uso/tokens-de-api";
import { dataEHora } from "@/componentes/chamados";
import { TAMANHO_MINIMO_DA_SENHA } from "@/casos-de-uso/usuarios";
import { Campo } from "@/componentes/campo";
import Link from "next/link";
import { botaoSecundario, tituloDeSecao } from "@/componentes/estilos";
import { Formulario } from "@/componentes/formulario";
import { CabecalhoDePagina } from "@/componentes/pagina";
import { nomeDoPapel } from "@/componentes/papeis";
import { contexto } from "@/servidor/contexto";
import { usaKeycloak } from "@/servidor/keycloak";
import { exigirUsuario } from "@/servidor/sessao";
import {
  acaoAlterarMeuNome,
  acaoCriarTokenDeApi,
  acaoDefinirResumoDiario,
  acaoRevogarTokenDeApi,
  acaoDesativarDuasEtapas,
  acaoTrocarMinhaSenha,
} from "./acoes";

export const metadata: Metadata = { title: "Minha conta" };

export default async function PaginaMinhaConta() {
  const usuario = await exigirUsuario();
  const doTime = ehDoTime(usuario.papel);
  const resumoDiario = doTime && (await obterResumoDiario(contexto(), usuario));
  const duasEtapas = await situacaoDasDuasEtapas(contexto(), usuario);
  const tokens = await listarTokensDeApi(contexto(), usuario);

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

      {doTime && (
        <section aria-labelledby="secao-resumo" className="mt-10">
          <h2 id="secao-resumo" className={tituloDeSecao}>
            Resumo diário
          </h2>
          <div className="mt-3">
            <Formulario acao={acaoDefinirResumoDiario} enviar="Salvar preferência" limparAoConcluir={false}>
              <label className="flex items-start gap-2 text-sm">
                <input type="checkbox" name="resumoDiario" defaultChecked={resumoDiario} className="mt-1" />
                <span>
                  Receber uma vez por dia, por e-mail, as notificações que ainda não li. Sem nada novo, o
                  e-mail não é enviado.
                </span>
              </label>
            </Formulario>
          </div>
        </section>
      )}

      {!usaKeycloak() && (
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
      )}

      <section aria-labelledby="secao-duas-etapas" className="mt-10">
        <h2 id="secao-duas-etapas" className={tituloDeSecao}>
          Verificação em duas etapas
        </h2>
        {duasEtapas.ativa ? (
          <>
            <p className="mt-2 text-sm">
              Ativa. Restam {duasEtapas.codigosDeRecuperacaoRestantes} de 10 códigos de recuperação.
              {duasEtapas.codigosDeRecuperacaoRestantes < 3 &&
                " Se acabarem, um Administrador pode redefinir a verificação."}
            </p>
            <div className="mt-3">
              <Formulario acao={acaoDesativarDuasEtapas} enviar="Desativar" classeDoBotao={botaoSecundario}>
                <Campo
                  nome="codigo"
                  titulo="Código do aplicativo ou de recuperação"
                  autoComplete="one-time-code"
                  required
                />
              </Formulario>
            </div>
          </>
        ) : (
          <>
            <p className="mt-2 text-sm text-apoio">
              Opcional. Depois de ativada, o login passa a pedir também um código do aplicativo autenticador do seu celular.
            </p>
            <Link href="/duas-etapas" className={`mt-3 inline-flex ${botaoSecundario}`}>
              Ativar
            </Link>
          </>
        )}
      </section>

      <section aria-labelledby="secao-tokens" className="mt-10">
        <h2 id="secao-tokens" className={tituloDeSecao}>
          Tokens de API
        </h2>
        <p className="mt-2 text-sm text-apoio">
          Para outro sistema usar a API do Intervo em seu nome, com os mesmos acessos que você tem. Envie o token no
          cabeçalho <code>Authorization: Bearer</code>. Ele aparece uma única vez, na criação.
        </p>
        {tokens.length > 0 && (
          <ul className="mt-3 divide-y divide-linha rounded-xl border border-linha">
            {tokens.map((token) => (
              <li key={token.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0 text-sm">
                  <p className="font-medium text-tinta">{token.nome}</p>
                  <p className="text-apoio">
                    {token.escrita ? "Leitura e escrita" : "Só leitura"} · criado em {dataEHora(token.criadoEm)} ·{" "}
                    {token.ultimoUsoEm ? `último uso em ${dataEHora(token.ultimoUsoEm)}` : "nunca usado"}
                  </p>
                </div>
                <Formulario
                  acao={acaoRevogarTokenDeApi}
                  enviar="Revogar"
                  descricaoDoBotao={`Revogar o token ${token.nome}`}
                  classeDoBotao={botaoSecundario}
                  confirmar="O sistema que usa este token perde o acesso na hora."
                  className="flex flex-col gap-2"
                >
                  <input type="hidden" name="tokenId" value={token.id} />
                </Formulario>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-4">
          <Formulario acao={acaoCriarTokenDeApi} enviar="Criar token">
            <Campo nome="nome" id="nome-do-token" titulo="Nome" dica="Para lembrar onde ele é usado, como “ERP da prefeitura”." required maxLength={80} />
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="escrita" value="sim" />
              Permitir escrita: tudo que o seu papel faz na tela
            </label>
          </Formulario>
        </div>
      </section>
    </div>
  );
}
