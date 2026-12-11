import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AcessoNegado } from "@/casos-de-uso/contexto";
import { listarUsuarios, type SituacaoDoUsuario } from "@/casos-de-uso/usuarios";
import { Campo } from "@/componentes/campo";
import { botaoSecundario, campo, cartao, rotulo } from "@/componentes/estilos";
import { Formulario } from "@/componentes/formulario";
import { nomeDoPapel } from "@/componentes/papeis";
import { papel } from "@/db/esquema";
import { contexto } from "@/servidor/contexto";
import { exigirUsuario } from "@/servidor/sessao";
import { acaoConvidar, acaoDesativar } from "../acoes";

export const metadata: Metadata = { title: "Usuários" };

const nomeDaSituacao: Record<SituacaoDoUsuario, string> = {
  ativo: "Ativo",
  convidado: "Convite pendente",
  desativado: "Desativado",
};

export default async function PaginaDeUsuarios() {
  const ator = await exigirUsuario();
  const usuarios = await listarUsuarios(contexto(), ator).catch((erro) => {
    if (erro instanceof AcessoNegado) notFound();
    throw erro;
  });

  return (
    <>
      <h1 className="text-2xl font-semibold">Usuários</h1>

      <div className={`mt-6 overflow-x-auto ${cartao}`}>
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-neutral-200 text-neutral-600">
              <th scope="col" className="py-2 pr-4 font-medium">Nome</th>
              <th scope="col" className="py-2 pr-4 font-medium">E-mail</th>
              <th scope="col" className="py-2 pr-4 font-medium">Papel</th>
              <th scope="col" className="py-2 pr-4 font-medium">Situação</th>
              <th scope="col" className="py-2 font-medium">
                <span className="sr-only">Ações</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-200">
            {usuarios.map((u) => (
              <tr key={u.id} className={u.situacao === "desativado" ? "text-neutral-500" : ""}>
                <th scope="row" className="py-2 pr-4 font-normal">{u.nome}</th>
                <td className="py-2 pr-4">{u.email}</td>
                <td className="py-2 pr-4">{nomeDoPapel[u.papel]}</td>
                <td className="py-2 pr-4">{nomeDaSituacao[u.situacao]}</td>
                <td className="py-2">
                  <div className="flex flex-wrap justify-end gap-2">
                    {u.situacao === "convidado" && (
                      <Formulario
                        acao={acaoConvidar}
                        enviar="Reenviar convite"
                        descricaoDoBotao={`Reenviar convite para ${u.nome}`}
                        classeDoBotao={botaoSecundario}
                        className="flex items-center gap-2"
                      >
                        <input type="hidden" name="email" value={u.email} />
                        <input type="hidden" name="nome" value={u.nome} />
                        <input type="hidden" name="papel" value={u.papel} />
                      </Formulario>
                    )}
                    {u.situacao !== "desativado" && u.id !== ator.id && (
                      <Formulario
                        acao={acaoDesativar}
                        enviar="Desativar"
                        descricaoDoBotao={`Desativar ${u.nome}`}
                        classeDoBotao={botaoSecundario}
                        className="flex items-center gap-2"
                      >
                        <input type="hidden" name="usuarioId" value={u.id} />
                      </Formulario>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <section aria-labelledby="convidar" className={`mt-10 max-w-lg ${cartao}`}>
        <h2 id="convidar" className="mb-4 text-lg font-semibold">
          Convidar pessoa
        </h2>
        <Formulario acao={acaoConvidar} enviar="Enviar convite">
          <Campo nome="nome" titulo="Nome" required autoComplete="off" />
          <Campo nome="email" titulo="E-mail" type="email" required autoComplete="off" />
          <div className="flex flex-col gap-1.5">
            <label htmlFor="papel" className={rotulo}>
              Papel
            </label>
            <select id="papel" name="papel" required defaultValue="" className={campo}>
              <option value="" disabled>
                Escolha…
              </option>
              {papel.enumValues.map((p) => (
                <option key={p} value={p}>
                  {nomeDoPapel[p]}
                </option>
              ))}
            </select>
          </div>
        </Formulario>
      </section>
    </>
  );
}
