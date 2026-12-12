"use client";

import { useEffect, useMemo, useRef, useState } from "react";

/**
 * Mostra miniaturas dos arquivos escolhidos no campo, com botão para tirar cada um, e
 * leva para o campo as imagens coladas (Ctrl+V) em qualquer ponto do formulário,
 * para que capturas de tela não precisem ser salvas em disco antes.
 */
export function PreviaDosAnexos({ campo }: { campo: string }) {
  const marcador = useRef<HTMLDivElement>(null);
  const [arquivos, setArquivos] = useState<File[]>([]);
  const colagens = useRef(0);

  const entrada = () => {
    const elemento = document.getElementById(campo);
    return elemento instanceof HTMLInputElement ? elemento : null;
  };

  function trocarArquivos(lista: File[]) {
    const campoDeArquivos = entrada();
    if (!campoDeArquivos) return;
    const juntos = new DataTransfer();
    for (const arquivo of lista) juntos.items.add(arquivo);
    campoDeArquivos.files = juntos.files;
    setArquivos(lista);
  }

  useEffect(() => {
    const formulario = marcador.current?.closest("form");
    const campoDeArquivos = entrada();
    if (!formulario || !campoDeArquivos) return;

    const aoEscolher = () => setArquivos([...(campoDeArquivos.files ?? [])]);
    // o reset do formulário (após enviar) limpa o campo sem disparar "change"
    const aoLimpar = () => setTimeout(aoEscolher);
    function aoColar(evento: ClipboardEvent) {
      const imagens = [...(evento.clipboardData?.files ?? [])].filter((arquivo) =>
        arquivo.type.startsWith("image/"),
      );
      if (imagens.length === 0 || !campoDeArquivos) return;
      evento.preventDefault();
      const atuais = [...(campoDeArquivos.files ?? [])];
      const colados = imagens.map((imagem) => {
        // o navegador chama toda imagem colada de "image.png"; numerar evita nomes repetidos
        const extensao = imagem.type.split("/")[1] ?? "png";
        return new File([imagem], `captura-${++colagens.current}.${extensao}`, { type: imagem.type });
      });
      trocarArquivos([...atuais, ...colados]);
    }

    campoDeArquivos.addEventListener("change", aoEscolher);
    formulario.addEventListener("reset", aoLimpar);
    formulario.addEventListener("paste", aoColar);
    return () => {
      campoDeArquivos.removeEventListener("change", aoEscolher);
      formulario.removeEventListener("reset", aoLimpar);
      formulario.removeEventListener("paste", aoColar);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- os ouvintes só dependem do campo
  }, [campo]);

  const enderecos = useMemo(
    () => arquivos.map((arquivo) => (arquivo.type.startsWith("image/") ? URL.createObjectURL(arquivo) : null)),
    [arquivos],
  );
  useEffect(() => () => enderecos.forEach((endereco) => endereco && URL.revokeObjectURL(endereco)), [enderecos]);

  return (
    <div ref={marcador}>
      {arquivos.length > 0 && (
        <ul className="mt-1 flex flex-wrap gap-3" aria-label="Arquivos que serão enviados">
          {arquivos.map((arquivo, i) => (
            <li key={`${arquivo.name}-${i}`} className="relative w-28 text-xs text-apoio">
              {enderecos[i] ? (
                // eslint-disable-next-line @next/next/no-img-element -- prévia local de um arquivo ainda não enviado
                <img
                  src={enderecos[i]!}
                  alt=""
                  className="h-20 w-28 rounded-lg border border-linha bg-fundo object-cover"
                />
              ) : (
                <div className="flex h-20 w-28 items-center justify-center rounded-lg border border-linha bg-fundo">
                  arquivo
                </div>
              )}
              <span className="mt-1 block truncate" title={arquivo.name}>
                {arquivo.name}
              </span>
              <button
                type="button"
                onClick={() => trocarArquivos(arquivos.filter((_, j) => j !== i))}
                aria-label={`Tirar ${arquivo.name}`}
                className="absolute -top-2 -right-2 flex size-6 cursor-pointer items-center justify-center rounded-full border border-linha bg-papel text-sm text-tinta hover:border-erro hover:text-erro"
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
