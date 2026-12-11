import {
  TAMANHO_MAXIMO_DA_DESCRICAO,
  TAMANHO_MAXIMO_DO_TITULO,
} from "@/casos-de-uso/chamados";
import { tipoDeChamado, urgencia, type Urgencia } from "@/db/esquema";
import { Campo } from "./campo";
import { nomeDaUrgencia, nomeDoTipo } from "./chamados";
import { campo, rotulo } from "./estilos";

function Opcoes<T extends string>({
  nome,
  titulo,
  valores,
  nomes,
  inicial,
}: {
  nome: string;
  titulo: string;
  valores: readonly T[];
  nomes: Record<T, string>;
  inicial?: T;
}) {
  return (
    <fieldset>
      <legend className={rotulo}>{titulo}</legend>
      <div className="mt-1.5 flex flex-wrap gap-x-5 gap-y-2">
        {valores.map((valor) => (
          <label key={valor} className="flex items-center gap-2">
            <input type="radio" name={nome} value={valor} defaultChecked={valor === inicial} required />
            {nomes[valor]}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Campos que o Solicitante preenche. O tipo só é oferecido na abertura (`comTipo`). */
export function CamposDoChamado({
  inicial,
  comTipo = false,
}: {
  inicial?: { titulo: string; descricao: string; urgencia: Urgencia };
  comTipo?: boolean;
}) {
  return (
    <>
      <Campo nome="titulo" titulo="Título" required maxLength={TAMANHO_MAXIMO_DO_TITULO} defaultValue={inicial?.titulo} />
      <div className="flex flex-col gap-1.5">
        <label htmlFor="descricao" className={rotulo}>
          Descrição
        </label>
        <textarea
          id="descricao"
          name="descricao"
          rows={8}
          required
          maxLength={TAMANHO_MAXIMO_DA_DESCRICAO}
          defaultValue={inicial?.descricao}
          aria-describedby="dica-da-descricao"
          className={campo}
        />
        <p id="dica-da-descricao" className="text-sm text-neutral-600">
          Conte o que acontece hoje, o que você esperava e, se for um problema, como reproduzi-lo.
        </p>
      </div>
      {comTipo && (
        <Opcoes nome="tipo" titulo="Tipo" valores={tipoDeChamado.enumValues} nomes={nomeDoTipo} />
      )}
      <Opcoes
        nome="urgencia"
        titulo="Urgência"
        valores={urgencia.enumValues}
        nomes={nomeDaUrgencia}
        inicial={inicial?.urgencia}
      />
    </>
  );
}
