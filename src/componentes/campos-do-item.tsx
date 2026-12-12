import { TAMANHO_MAXIMO_DA_DESCRICAO, TAMANHO_MAXIMO_DO_TITULO } from "@/casos-de-uso/chamados";
import { codigoDoEpico } from "@/casos-de-uso/epicos";
import { PONTOS_MAXIMOS } from "@/casos-de-uso/itens";
import { tipoDeItem, type TipoDeItem } from "@/db/esquema";
import { Campo } from "./campo";
import { campo, rotulo } from "./estilos";
import { nomeDoTipoDeItem } from "./itens";

type Opcao = { id: string; numero?: number; titulo: string };

/** Campos de um Item, na criação e na edição. `chamados` são os que podem recebê-lo. */
export function CamposDoItem({
  inicial,
  responsaveis,
  chamados,
  epicos,
}: {
  inicial?: {
    titulo: string;
    descricao: string;
    tipo: TipoDeItem;
    pontos: number | null;
    responsavelId: string | null;
    chamadoId: string | null;
    epicoId?: string | null;
  };
  responsaveis: { id: string; nome: string }[];
  chamados: Opcao[];
  epicos: { id: string; numero: number; titulo: string }[];
}) {
  return (
    <>
      <Campo
        nome="titulo"
        titulo="Título"
        required
        maxLength={TAMANHO_MAXIMO_DO_TITULO}
        defaultValue={inicial?.titulo}
      />
      <div className="flex flex-col gap-1.5">
        <label htmlFor="descricao" className={rotulo}>
          Descrição (opcional)
        </label>
        <textarea
          id="descricao"
          name="descricao"
          rows={5}
          maxLength={TAMANHO_MAXIMO_DA_DESCRICAO}
          defaultValue={inicial?.descricao}
          className={campo}
        />
      </div>
      <fieldset>
        <legend className={rotulo}>Tipo</legend>
        <div className="mt-1.5 flex flex-wrap gap-x-5 gap-y-2">
          {tipoDeItem.enumValues.map((valor) => (
            <label key={valor} className="flex min-h-11 items-center gap-2 sm:min-h-6">
              <input
                type="radio"
                name="tipo"
                value={valor}
                defaultChecked={valor === inicial?.tipo}
                required
              />
              {nomeDoTipoDeItem[valor]}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="responsavelId" className={rotulo}>
            Responsável
          </label>
          <select
            id="responsavelId"
            name="responsavelId"
            defaultValue={inicial?.responsavelId ?? ""}
            className={campo}
          >
            <option value="">Ninguém</option>
            {responsaveis.map((pessoa) => (
              <option key={pessoa.id} value={pessoa.id}>
                {pessoa.nome}
              </option>
            ))}
          </select>
        </div>
        <Campo
          nome="pontos"
          titulo="Pontos (opcional)"
          type="number"
          inputMode="numeric"
          min={0}
          max={PONTOS_MAXIMOS}
          step={1}
          defaultValue={inicial?.pontos ?? ""}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="chamadoId" className={rotulo}>
          Chamado de origem
        </label>
        <select
          id="chamadoId"
          name="chamadoId"
          defaultValue={inicial?.chamadoId ?? ""}
          aria-describedby="dica-do-chamado"
          className={campo}
        >
          <option value="">Nenhum (trabalho interno do Time)</option>
          {chamados.map((chamado) => (
            <option key={chamado.id} value={chamado.id}>
              {chamado.numero !== undefined ? `#${chamado.numero} — ` : ""}
              {chamado.titulo}
            </option>
          ))}
        </select>
        <p id="dica-do-chamado" className="text-sm text-apoio">
          Só Chamados aceitos na Triagem e ainda não concluídos podem receber Itens.
        </p>
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="epicoId" className={rotulo}>
          Épico
        </label>
        <select id="epicoId" name="epicoId" defaultValue={inicial?.epicoId ?? ""} className={campo}>
          <option value="">Nenhum</option>
          {epicos.map((epico) => (
            <option key={epico.id} value={epico.id}>
              {codigoDoEpico(epico.numero)} — {epico.titulo}
            </option>
          ))}
        </select>
      </div>
    </>
  );
}
