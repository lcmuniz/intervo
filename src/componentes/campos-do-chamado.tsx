import {
  TAMANHO_MAXIMO_DA_DESCRICAO,
  TAMANHO_MAXIMO_DO_TITULO,
} from "@/casos-de-uso/chamados";
import { tipoDeChamado, urgencia, type Urgencia } from "@/db/esquema";
import { Campo } from "./campo";
import { nomeDaUrgencia, nomeDoTipo } from "./chamados";
import { DescricaoDoChamado } from "./descricao-do-chamado";
import { campo, rotulo } from "./estilos";

function Opcoes<T extends string>({
  nome,
  titulo,
  valores,
  nomes,
  inicial,
  dica,
}: {
  nome: string;
  titulo: string;
  valores: readonly T[];
  nomes: Record<T, string>;
  inicial?: T;
  dica?: string;
}) {
  return (
    <fieldset>
      <legend className={rotulo}>{titulo}</legend>
      <div className="mt-1.5 flex flex-wrap gap-x-5 gap-y-2">
        {valores.map((valor) => (
          <label key={valor} className="flex min-h-11 items-center gap-2 sm:min-h-6">
            <input type="radio" name={nome} value={valor} defaultChecked={valor === inicial} required />
            {nomes[valor]}
          </label>
        ))}
      </div>
      {dica && <p className="text-sm text-apoio">{dica}</p>}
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
        <DescricaoDoChamado
          roteiro={comTipo}
          id="descricao"
          name="descricao"
          rows={8}
          required
          maxLength={TAMANHO_MAXIMO_DA_DESCRICAO}
          defaultValue={inicial?.descricao}
          aria-describedby="dica-da-descricao"
          className={campo}
        />
        <p id="dica-da-descricao" className="text-sm text-apoio">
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
        dica="Alta: impede o trabalho de hoje. Média: atrapalha, mas há como contornar. Baixa: pode esperar."
      />
    </>
  );
}
