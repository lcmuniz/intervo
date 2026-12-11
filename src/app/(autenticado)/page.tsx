import Link from "next/link";
import { listarProjetos } from "@/casos-de-uso/projetos";
import { Campo } from "@/componentes/campo";
import { campo, cartao, rotulo } from "@/componentes/estilos";
import { Formulario } from "@/componentes/formulario";
import { contexto } from "@/servidor/contexto";
import { exigirUsuario } from "@/servidor/sessao";
import { acaoCriarProjeto } from "./acoes";

export default async function PaginaDeProjetos() {
  const usuario = await exigirUsuario();
  const projetos = await listarProjetos(contexto(), usuario);
  const ehAdministrador = usuario.papel === "administrador";

  return (
    <>
      <h1 className="text-2xl font-semibold">Projetos</h1>

      {projetos.length === 0 ? (
        <p className="mt-4 text-neutral-600">
          {ehAdministrador
            ? "Ainda não há Projetos. Crie o primeiro abaixo."
            : "Você ainda não está vinculado a nenhum Projeto. Fale com o Administrador."}
        </p>
      ) : (
        <ul className="mt-6 grid gap-4 sm:grid-cols-2">
          {projetos.map((projeto) => (
            <li key={projeto.id}>
              <Link
                href={`/projetos/${projeto.id}`}
                className={`block h-full hover:border-neutral-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 ${cartao}`}
              >
                <h2 className="font-semibold">{projeto.nome}</h2>
                <p className="mt-1 text-sm text-neutral-600">{projeto.descricao}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {ehAdministrador && (
        <section aria-labelledby="novo-projeto" className={`mt-10 max-w-lg ${cartao}`}>
          <h2 id="novo-projeto" className="mb-4 text-lg font-semibold">
            Novo Projeto
          </h2>
          <Formulario acao={acaoCriarProjeto} enviar="Criar Projeto">
            <Campo nome="nome" titulo="Nome" required />
            <div className="flex flex-col gap-1.5">
              <label htmlFor="descricao" className={rotulo}>
                Descrição
              </label>
              <textarea id="descricao" name="descricao" rows={3} className={campo} />
            </div>
          </Formulario>
        </section>
      )}
    </>
  );
}
