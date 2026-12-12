import type { CampoAlterado } from "@/casos-de-uso/alteracoes";
import type { TipoDeItem, Urgencia } from "@/db/esquema";
import { dataEHora, nomeDaUrgencia } from "./chamados";
import { cartao, tituloDeSecao } from "./estilos";
import { nomeDoTipoDeItem } from "./itens";

type Alteracao = {
  campo: CampoAlterado;
  valorAnterior: string | null;
  valorNovo: string | null;
  autor: string;
  em: Date;
};

const nomeDoCampo: Record<CampoAlterado, string> = {
  titulo: "Título",
  descricao: "Descrição",
  tipo: "Tipo",
  urgencia: "Urgência",
  pontos: "Pontos",
  responsavel: "Responsável",
  chamado: "Chamado",
  sprint: "Sprint",
  epico: "Épico",
  comentario: "Comentário",
};

// textos longos não cabem numa linha: mostram antes e depois sob demanda
const longos: CampoAlterado[] = ["descricao", "comentario"];

function legivel(campo: CampoAlterado, valor: string | null) {
  if (valor === null || valor === "") return "vazio";
  if (campo === "urgencia") return nomeDaUrgencia[valor as Urgencia];
  if (campo === "tipo") return nomeDoTipoDeItem[valor as TipoDeItem] ?? valor;
  return valor;
}

/** Registro de alterações de um Chamado ou Item, só para o Time. */
export function SecaoDeAlteracoes({ alteracoes }: { alteracoes: Alteracao[] }) {
  return (
    <section aria-labelledby="alteracoes" className={cartao}>
      <h2 id="alteracoes" className={tituloDeSecao}>
        Alterações
      </h2>
      <p className="mt-1 text-sm text-apoio">Visível só ao Time.</p>
      {alteracoes.length === 0 ? (
        <p className="mt-2 text-apoio">Sem alterações.</p>
      ) : (
        <ol className="mt-3 flex flex-col gap-3 border-l-2 border-linha pl-4">
          {alteracoes.map((a, indice) => (
            <li key={indice} className="text-sm">
              <p>
                <span className="font-medium">
                  {a.campo === "comentario"
                    ? "Comentário editado"
                    : nomeDoCampo[a.campo]}
                </span>
                {!longos.includes(a.campo) && (
                  <>
                    : {legivel(a.campo, a.valorAnterior)} →{" "}
                    {legivel(a.campo, a.valorNovo)}
                  </>
                )}{" "}
                <span className="text-apoio tabular-nums">
                  por {a.autor} em {dataEHora(a.em)}
                </span>
              </p>
              {longos.includes(a.campo) && (
                <details className="mt-1">
                  <summary className="cursor-pointer text-apoio">
                    Ver antes e depois
                  </summary>
                  <p className="mt-1 text-xs font-medium text-apoio">Antes</p>
                  <p className="whitespace-pre-wrap">
                    {legivel(a.campo, a.valorAnterior)}
                  </p>
                  <p className="mt-1 text-xs font-medium text-apoio">Depois</p>
                  <p className="whitespace-pre-wrap">
                    {legivel(a.campo, a.valorNovo)}
                  </p>
                </details>
              )}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
