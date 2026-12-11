import type { Metadata } from "next";
import { listarVinculaveis } from "@/casos-de-uso/projetos";
import { botaoSecundario, campo, cartao, rotulo } from "@/componentes/estilos";
import { Formulario } from "@/componentes/formulario";
import { nomeDoPapel } from "@/componentes/papeis";
import { contexto } from "@/servidor/contexto";
import { carregarProjeto } from "@/servidor/projeto";
import { acaoArquivarProjeto, acaoDesvincular, acaoVincular } from "../../../acoes";

export const metadata: Metadata = { title: "Pessoas" };

export default async function PaginaDePessoas({ params }: { params: Promise<{ id: string }> }) {
  const { usuario, projeto } = await carregarProjeto((await params).id);
  const ehAdministrador = usuario.papel === "administrador";
  const vinculaveis = ehAdministrador
    ? await listarVinculaveis(contexto(), usuario, projeto.id)
    : [];

  return (
    <>
      <section aria-labelledby="vinculados" className={cartao}>
        <h1 id="vinculados" className="mb-4 text-lg font-semibold">
          Pessoas vinculadas
        </h1>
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
