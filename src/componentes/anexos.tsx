import { type Anexo, ehPdf, MAXIMO_DE_ARQUIVOS, tamanhoLegivel } from "@/casos-de-uso/anexos-armazenados";
import type { LimitesDeAnexo } from "@/casos-de-uso/contexto";
import { PreviaDosAnexos } from "./previa-dos-anexos";
import { link, rotulo } from "./estilos";
import { ImagemAmpliavel } from "./imagem-ampliavel";

/** Nome e tamanho de um anexo. Imagem ganha miniatura, PDF abre em janela própria e o resto é baixado. */
export function LinkDoAnexo({ anexo, base = "/anexos" }: { anexo: Anexo; base?: string }) {
  return (
    <>
      {anexo.ehImagem ? (
        <ImagemAmpliavel endereco={`${base}/${anexo.id}`} nome={anexo.nome} />
      ) : (
        <a
          href={`${base}/${anexo.id}`}
          target={ehPdf(anexo.tipo) ? "_blank" : undefined}
          rel="noopener"
          className={`block ${link}`}
        >
          {anexo.nome}
        </a>
      )}
      <span className="text-apoio">
        {" "}
        ({tamanhoLegivel(anexo.tamanho)}
        {ehPdf(anexo.tipo) && ", abre em nova janela"})
      </span>
    </>
  );
}

/** Os anexos de um Chamado, comentário ou Item. */
export function ListaDeAnexos({
  anexos,
  base = "/anexos",
}: {
  anexos: Anexo[];
  /** Rota que entrega o arquivo. A do link de acompanhamento confere o código em vez da sessão. */
  base?: string;
}) {
  if (anexos.length === 0) return null;
  return (
    <ul className="mt-2 flex flex-wrap gap-3">
      {anexos.map((anexo) => (
        <li key={anexo.id} className="text-sm">
          <LinkDoAnexo anexo={anexo} base={base} />
        </li>
      ))}
    </ul>
  );
}

/** Caixas de marcar para escolher anexos já guardados (envia `anexoIds`). Começam todas marcadas. */
export function EscolhaDeAnexos({ anexos, titulo }: { anexos: Anexo[]; titulo: string }) {
  return (
    <fieldset>
      <legend className={rotulo}>{titulo}</legend>
      <ul className="mt-2 flex flex-wrap gap-3">
        {anexos.map((anexo) => (
          <li key={anexo.id}>
            <label className="flex w-36 cursor-pointer flex-col gap-1 text-sm">
              {anexo.ehImagem ? (
                // eslint-disable-next-line @next/next/no-img-element -- o arquivo é servido pela rota que confere o acesso
                <img
                  src={`/anexos/${anexo.id}`}
                  alt=""
                  width={144}
                  height={96}
                  loading="lazy"
                  className="h-24 w-36 rounded-lg border border-linha bg-fundo object-cover"
                />
              ) : (
                <span className="flex h-24 w-36 items-center justify-center rounded-lg border border-linha bg-fundo text-apoio">
                  arquivo
                </span>
              )}
              <span className="flex items-start gap-2">
                <input type="checkbox" name="anexoIds" value={anexo.id} defaultChecked className="mt-1" />
                <span className="min-w-0 truncate" title={anexo.nome}>
                  {anexo.nome}
                </span>
              </span>
            </label>
          </li>
        ))}
      </ul>
    </fieldset>
  );
}

/** Campo de envio de arquivos. `limites` vem da configuração do servidor. */
export function CampoDeAnexos({
  id = "anexos",
  limites,
  titulo = "Anexos (opcional)",
  tipos = "Imagens, PDF e documentos.",
}: {
  id?: string;
  limites: LimitesDeAnexo;
  titulo?: string;
  /** Frase que diz que tipos de arquivo cabem, ao fim da dica. */
  tipos?: string;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className={rotulo}>
        {titulo}
      </label>
      <input
        id={id}
        name="anexos"
        type="file"
        multiple
        accept={limites.tiposAceitos.join(",")}
        aria-describedby={`dica-${id}`}
        className="text-sm file:mr-3 file:min-h-11 file:cursor-pointer file:rounded-lg file:border file:border-solid file:border-linha file:bg-papel file:px-3 file:py-2 file:text-sm file:font-medium file:text-tinta hover:file:border-teal sm:file:min-h-10"
      />
      <p id={`dica-${id}`} className="text-sm text-apoio">
        Até {MAXIMO_DE_ARQUIVOS} arquivos, de no máximo {tamanhoLegivel(limites.tamanhoMaximoEmBytes)} cada
        {limites.tamanhoMaximoDoPdfEmBytes && ` (PDF, até ${tamanhoLegivel(limites.tamanhoMaximoDoPdfEmBytes)})`}.{" "}
        {tipos} Também dá para colar uma captura de tela (Ctrl+V).
      </p>
      <PreviaDosAnexos campo={id} />
    </div>
  );
}
