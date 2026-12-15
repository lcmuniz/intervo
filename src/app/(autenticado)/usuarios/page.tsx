import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AcessoNegado } from "@/casos-de-uso/contexto";
import { listarUsuarios, type SituacaoDoUsuario } from "@/casos-de-uso/usuarios";
import { Campo } from "@/componentes/campo";
import { botaoDeAcao, botaoSecundario, campo, rotulo } from "@/componentes/estilos";
import { Formulario } from "@/componentes/formulario";
import { Janela } from "@/componentes/janela";
import { listaDeLinhas } from "@/componentes/linha-de-chamado";
import { CabecalhoDePagina } from "@/componentes/pagina";
import { nomeDoPapel } from "@/componentes/papeis";
import { Selo } from "@/componentes/status";
import { type Papel, papel } from "@/db/esquema";
import { contexto } from "@/servidor/contexto";
import { usaKeycloak } from "@/servidor/keycloak";
import { exigirUsuario } from "@/servidor/sessao";
import {
  acaoConvidar,
  acaoDesativar,
  acaoEditarUsuario,
  acaoReativar,
  acaoRedefinirDuasEtapas,
} from "../acoes";

export const metadata: Metadata = { title: "Usuários" };

const situacao: Record<SituacaoDoUsuario, { nome: string; tom: "sucesso" | "aviso" | "neutro" }> = {
  ativo: { nome: "Ativo", tom: "sucesso" },
  convidado: { nome: "Convite pendente", tom: "aviso" },
  desativado: { nome: "Desativado", tom: "neutro" },
};

export default async function PaginaDeUsuarios() {
  const ator = await exigirUsuario();
  const usuarios = await listarUsuarios(contexto(), ator).catch((erro) => {
    if (erro instanceof AcessoNegado) notFound();
    throw erro;
  });

  return (
    <div className="mx-auto max-w-6xl">
      <CabecalhoDePagina titulo="Usuários">
        <Janela abrir="Convidar pessoa" titulo="Convidar pessoa" classeDoBotao={botaoDeAcao}>
          <Formulario acao={acaoConvidar} enviar="Enviar convite">
            <CamposDoUsuario />
          </Formulario>
        </Janela>
      </CabecalhoDePagina>

      <ul className={`mt-6 ${listaDeLinhas}`}>
        {usuarios.map((u) => (
          <li
            key={u.id}
            className="flex flex-col gap-x-4 gap-y-3 px-4 py-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:px-5"
          >
            <div className="min-w-0">
              <p className={`font-semibold ${u.situacao === "desativado" ? "text-apoio" : ""}`}>
                {u.nome}
              </p>
              <p className="text-sm break-all text-apoio">
                <span className="font-mono text-tinta">@{u.username}</span> · {u.email}
              </p>
              <p className="mt-2 flex flex-wrap gap-2">
                <Selo>{nomeDoPapel[u.papel]}</Selo>
                <Selo tom={situacao[u.situacao].tom}>{situacao[u.situacao].nome}</Selo>
                {u.duasEtapas && <Selo>Duas etapas</Selo>}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {u.situacao === "convidado" && (
                <Formulario
                  acao={acaoConvidar}
                  enviar="Reenviar convite"
                  descricaoDoBotao={`Reenviar convite para ${u.nome}`}
                  classeDoBotao={botaoSecundario}
                  className="flex flex-col items-start gap-2"
                >
                  <input type="hidden" name="email" value={u.email} />
                  <input type="hidden" name="username" value={u.username} />
                  <input type="hidden" name="nome" value={u.nome} />
                  <input type="hidden" name="papel" value={u.papel} />
                </Formulario>
              )}
              <Janela abrir="Editar" titulo={`Editar ${u.nome}`} classeDoBotao={botaoSecundario}>
                <Formulario acao={acaoEditarUsuario} enviar="Salvar" limparAoConcluir={false}>
                  <input type="hidden" name="usuarioId" value={u.id} />
                  <CamposDoUsuario sufixo={u.id} valores={u} />
                  {u.id === ator.id && (
                    <p className="text-sm text-apoio">
                      Trocar o seu e-mail encerra a sua sessão; trocar o seu papel tira o seu acesso a esta página.
                    </p>
                  )}
                </Formulario>
              </Janela>
              {u.duasEtapas && (
                <Formulario
                  acao={acaoRedefinirDuasEtapas}
                  enviar="Redefinir duas etapas"
                  descricaoDoBotao={`Redefinir a verificação em duas etapas de ${u.nome}`}
                  classeDoBotao={botaoSecundario}
                  confirmar={`${u.nome} perde a verificação atual e os códigos de recuperação, e as sessões são encerradas.`}
                  className="flex flex-col items-start gap-2"
                >
                  <input type="hidden" name="usuarioId" value={u.id} />
                </Formulario>
              )}
              {u.situacao === "desativado" && (
                <Formulario
                  acao={acaoReativar}
                  enviar="Reativar"
                  descricaoDoBotao={`Reativar ${u.nome}`}
                  classeDoBotao={botaoSecundario}
                  className="flex flex-col items-start gap-2"
                >
                  <input type="hidden" name="usuarioId" value={u.id} />
                </Formulario>
              )}
              {u.situacao !== "desativado" && u.id !== ator.id && (
                <Formulario
                  acao={acaoDesativar}
                  enviar="Desativar"
                  descricaoDoBotao={`Desativar ${u.nome}`}
                  classeDoBotao={botaoSecundario}
                  confirmar={`${u.nome} não consegue mais entrar no Intervo.`}
                  className="flex flex-col items-start gap-2"
                >
                  <input type="hidden" name="usuarioId" value={u.id} />
                </Formulario>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Campos do convite e da edição. Na edição, há um formulário por linha: `sufixo` mantém os ids únicos. */
function CamposDoUsuario({
  sufixo = "",
  valores,
}: {
  sufixo?: string;
  valores?: { nome: string; username: string; email: string; papel: Papel };
}) {
  const id = (nome: string) => (sufixo ? `${nome}-${sufixo}` : nome);
  return (
    <>
      <Campo nome="nome" id={id("nome")} titulo="Nome" required defaultValue={valores?.nome} />
      <Campo
        nome="username"
        id={id("username")}
        titulo="Username"
        required
        spellCheck={false}
        placeholder="ex.: joao.silva"
        dica={usaKeycloak() ? undefined : "Também pode ser usado no lugar do e-mail para entrar."}
        defaultValue={valores?.username}
      />
      <Campo
        nome="email"
        id={id("email")}
        titulo="E-mail"
        type="email"
        required
        dica={usaKeycloak() ? "O mesmo da conta institucional: é por ele que a pessoa entra." : undefined}
        defaultValue={valores?.email}
      />
      <div className="flex flex-col gap-1.5">
        <label htmlFor={id("papel")} className={rotulo}>
          Papel
        </label>
        <select id={id("papel")} name="papel" required defaultValue={valores?.papel ?? ""} className={campo}>
          <option value="" disabled>
            Escolha…
          </option>
          {papel.enumValues.filter((p) => p !== "externo").map((p) => (
            <option key={p} value={p}>
              {nomeDoPapel[p]}
            </option>
          ))}
        </select>
      </div>
    </>
  );
}
