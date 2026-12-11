import { type Anexo, MAXIMO_DE_ARQUIVOS, tamanhoLegivel } from "@/casos-de-uso/anexos-armazenados";
import { rotulo } from "./estilos";

/** Lista de anexos com nome original e tamanho. Imagens ganham uma miniatura. */
export function ListaDeAnexos({ anexos }: { anexos: Anexo[] }) {
  if (anexos.length === 0) return null;
  return (
    <ul className="mt-2 flex flex-wrap gap-3">
      {anexos.map((anexo) => (
        <li key={anexo.id} className="text-sm">
          <a href={`/anexos/${anexo.id}`} className="block underline" target={anexo.ehImagem ? "_blank" : undefined}>
            {anexo.ehImagem && (
              // eslint-disable-next-line @next/next/no-img-element -- o arquivo é servido pela rota que confere o acesso, não pelo otimizador de imagens
              <img
                src={`/anexos/${anexo.id}`}
                alt=""
                loading="lazy"
                className="mb-1 h-24 max-w-48 rounded border border-neutral-200 object-cover"
              />
            )}
            {anexo.nome}
          </a>
          <span className="text-neutral-600"> ({tamanhoLegivel(anexo.tamanho)})</span>
        </li>
      ))}
    </ul>
  );
}

/** Campo de envio de arquivos. `limites` vem da configuração do servidor. */
export function CampoDeAnexos({
  id = "anexos",
  limites,
}: {
  id?: string;
  limites: { tamanhoMaximoEmBytes: number; tiposAceitos: string[] };
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className={rotulo}>
        Anexos (opcional)
      </label>
      <input
        id={id}
        name="anexos"
        type="file"
        multiple
        accept={limites.tiposAceitos.join(",")}
        aria-describedby={`dica-${id}`}
        className="text-sm file:mr-3 file:rounded-md file:border file:border-neutral-300 file:bg-white file:px-3 file:py-1.5 file:text-sm hover:file:bg-neutral-100"
      />
      <p id={`dica-${id}`} className="text-sm text-neutral-600">
        Até {MAXIMO_DE_ARQUIVOS} arquivos, de no máximo {tamanhoLegivel(limites.tamanhoMaximoEmBytes)} cada.
        Imagens, PDF e documentos.
      </p>
    </div>
  );
}
