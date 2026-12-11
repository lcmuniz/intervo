import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AcessoNegado } from "@/casos-de-uso/contexto";
import { obterProjeto } from "@/casos-de-uso/projetos";
import { listarUsuarios } from "@/casos-de-uso/usuarios";
import { botaoSecundario, campo, cartao, rotulo } from "@/componentes/estilos";
import { Formulario } from "@/componentes/formulario";
import { nomeDoPapel } from "@/componentes/papeis";
import { contexto } from "@/servidor/contexto";
import { exigirUsuario } from "@/servidor/sessao";
import { acaoArquivarProjeto, acaoDesvincular, acaoVincular } from "../../acoes";

type Props = { params: Promise<{ id: string }> };

async function carregar({ params }: Props) {
  const usuario = await exigirUsuario();
  const { id } = await params;
  try {
    return { usuario, projeto: await obterProjeto(contexto(), usuario, id) };
  } catch (erro) {
    // sem acesso e inexistente respondem igual: página não encontrada
    if (erro instanceof AcessoNegado) notFound();
    throw erro;
  }
}

export const metadata: Metadata = { title: "Projeto" };

export default async function PaginaDoProjeto(props: Props) {
  const { usuario, projeto } = await carregar(props);
  const ehAdministrador = usuario.papel === "administrador";
  const vinculaveis = ehAdministrador
    ? (await listarUsuarios(contexto(), usuario)).filter(
        (u) =>
          u.papel !== "administrador" &&
          u.situacao !== "desativado" &&
          !projeto.vinculados.some((v) => v.id === u.id),
      )
    : [];

  return (
    <>
      <h1 className="text-2xl font-semibold">
        {projeto.nome}
        {projeto.arquivado && (
          <span className="ml-3 rounded bg-neutral-200 px-2 py-0.5 align-middle text-sm font-normal">
            Arquivado
          </span>
        )}
      </h1>
      {projeto.descricao && <p className="mt-2 text-neutral-600">{projeto.descricao}</p>}

      <section aria-labelledby="vinculados" className={`mt-8 ${cartao}`}>
        <h2 id="vinculados" className="mb-4 text-lg font-semibold">
          Pessoas vinculadas
        </h2>
        {projeto.vinculados.length === 0 ? (
          <p className="text-neutral-600">Ninguém vinculado ainda.</p>
        ) : (
          <ul className="divide-y divide-neutral-200">
            {projeto.vinculados.map((pessoa) => (
              <li key={pessoa.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span>
                  {pessoa.nome}{" "}
                  <span className="text-sm text-neutral-500">({nomeDoPapel[pessoa.papel]})</span>
                </span>
                {ehAdministrador && !projeto.arquivado && (
                  <Formulario
                    acao={acaoDesvincular}
                    enviar="Desvincular"
                    descricaoDoBotao={`Desvincular ${pessoa.nome}`}
                    classeDoBotao={botaoSecundario}
                    className="flex items-center gap-2"
                  >
                    <input type="hidden" name="projetoId" value={projeto.id} />
                    <input type="hidden" name="usuarioId" value={pessoa.id} />
                  </Formulario>
                )}
              </li>
            ))}
          </ul>
        )}

        {ehAdministrador && !projeto.arquivado && (
          <div className="mt-6 max-w-md border-t border-neutral-200 pt-4">
            {vinculaveis.length === 0 ? (
              <p className="text-sm text-neutral-600">
                Não há mais ninguém para vincular. Convide pessoas na página Usuários.
              </p>
            ) : (
              <Formulario acao={acaoVincular} enviar="Vincular">
                <input type="hidden" name="projetoId" value={projeto.id} />
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="usuarioId" className={rotulo}>
                    Vincular pessoa
                  </label>
                  <select id="usuarioId" name="usuarioId" required defaultValue="" className={campo}>
                    <option value="" disabled>
                      Escolha…
                    </option>
                    {vinculaveis.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.nome} ({nomeDoPapel[u.papel]})
                      </option>
                    ))}
                  </select>
                </div>
              </Formulario>
            )}
          </div>
        )}
      </section>

      {ehAdministrador && !projeto.arquivado && (
        <section aria-labelledby="arquivar" className={`mt-8 ${cartao}`}>
          <h2 id="arquivar" className="text-lg font-semibold">
            Arquivar Projeto
          </h2>
          <p className="mt-1 mb-4 text-sm text-neutral-600">
            O Projeto sai das listas e fica inacessível para quem não é Administrador. Nada é
            apagado.
          </p>
          <Formulario
            acao={acaoArquivarProjeto}
            enviar="Arquivar este Projeto"
            classeDoBotao={botaoSecundario}
            className="flex flex-col items-start gap-2"
          >
            <input type="hidden" name="projetoId" value={projeto.id} />
          </Formulario>
        </section>
      )}
    </>
  );
}
