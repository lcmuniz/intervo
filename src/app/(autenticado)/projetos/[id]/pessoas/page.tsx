import type { Metadata } from "next";
import { listarVinculaveis } from "@/casos-de-uso/projetos";
import { botaoSecundario, campo, cartao, rotulo, tituloDePagina, tituloDeSecao } from "@/componentes/estilos";
import { Formulario } from "@/componentes/formulario";
import { nomeDoPapel } from "@/componentes/papeis";
import { Selo } from "@/componentes/status";
import { contexto } from "@/servidor/contexto";
import { carregarProjeto } from "@/servidor/projeto";
import {
  acaoArquivarProjeto,
  acaoDesarquivarProjeto,
  acaoDesvincular,
  acaoVincular,
} from "../../../acoes";

export const metadata: Metadata = { title: "Pessoas" };

export default async function PaginaDePessoas({ params }: { params: Promise<{ id: string }> }) {
  const { usuario, projeto } = await carregarProjeto((await params).id);
  const ehAdministrador = usuario.papel === "administrador";
  const vinculaveis = ehAdministrador
    ? await listarVinculaveis(contexto(), usuario, projeto.id)
    : [];

  return (
    <div className="mx-auto max-w-6xl">
      <h1 id="vinculados" className={tituloDePagina}>
        Pessoas vinculadas
      </h1>
      <section aria-labelledby="vinculados" className={`mt-6 ${cartao}`}>
        {projeto.vinculados.length === 0 ? (
          <p className="text-apoio">Ninguém vinculado ainda. Sem vínculo, só o Administrador vê este Projeto.</p>
        ) : (
          <ul className="divide-y divide-linha">
            {projeto.vinculados.map((pessoa) => (
              <li key={pessoa.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <span className="flex flex-wrap items-center gap-2 font-medium">
                  {pessoa.nome}
                  <Selo>{nomeDoPapel[pessoa.papel]}</Selo>
                </span>
                {ehAdministrador && !projeto.arquivado && (
                  <Formulario
                    acao={acaoDesvincular}
                    enviar="Desvincular"
                    descricaoDoBotao={`Desvincular ${pessoa.nome}`}
                    classeDoBotao={botaoSecundario}
                    confirmar={`${pessoa.nome} deixa de ver este Projeto e os Chamados dele.`}
                    className="flex flex-col items-end gap-2"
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
          <div className="mt-6 max-w-md border-t border-linha pt-5">
            {vinculaveis.length === 0 ? (
              <p className="text-sm text-apoio">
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
          <h2 id="arquivar" className={tituloDeSecao}>
            Arquivar Projeto
          </h2>
          <p className="mt-1 mb-4 text-sm text-apoio">
            O Projeto sai das listas e fica inacessível para quem não é Administrador. Nada é
            apagado.
          </p>
          <Formulario
            acao={acaoArquivarProjeto}
            enviar="Arquivar este Projeto"
            classeDoBotao={botaoSecundario}
            confirmar="O Projeto sai das listas de todos e não aceita mais alterações."
            className="flex flex-col items-start gap-2"
          >
            <input type="hidden" name="projetoId" value={projeto.id} />
          </Formulario>
        </section>
      )}

      {ehAdministrador && projeto.arquivado && (
        <section aria-labelledby="desarquivar" className={`mt-8 ${cartao}`}>
          <h2 id="desarquivar" className={tituloDeSecao}>
            Desarquivar Projeto
          </h2>
          <p className="mt-1 mb-4 text-sm text-apoio">
            O Projeto volta às listas, e quem continua vinculado recupera o acesso.
          </p>
          <Formulario
            acao={acaoDesarquivarProjeto}
            enviar="Desarquivar este Projeto"
            classeDoBotao={botaoSecundario}
            className="flex flex-col items-start gap-2"
          >
            <input type="hidden" name="projetoId" value={projeto.id} />
          </Formulario>
        </section>
      )}
    </div>
  );
}
