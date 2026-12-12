"use client";

import { useState, useTransition } from "react";
import { botaoPrimario, campo, rotulo } from "@/componentes/estilos";
import { acaoConferirImportacao, acaoImportar } from "./acoes";

type Previa = Awaited<ReturnType<typeof acaoConferirImportacao>>;

/** Escolher o arquivo já mostra a prévia; o botão de importar só aparece quando não há erros. */
export function Importacao({ projetoId }: { projetoId: string }) {
  const [conteudo, setConteudo] = useState("");
  const [previa, setPrevia] = useState<Previa | null>(null);
  const [resultado, setResultado] = useState<{ ok?: string; erro?: string } | null>(null);
  const [enviando, iniciar] = useTransition();

  const conferir = (arquivo: File | undefined) => {
    setPrevia(null);
    setResultado(null);
    if (!arquivo) return;
    iniciar(async () => {
      const texto = await arquivo.text();
      setConteudo(texto);
      setPrevia(await acaoConferirImportacao(projetoId, texto));
    });
  };
  const gravar = () =>
    iniciar(async () => {
      const estado = await acaoImportar(projetoId, conteudo);
      setResultado(estado);
      if (estado.ok) setPrevia(null);
    });

  const um = previa?.previa?.linhas === 1;
  const nome = previa?.previa?.tipo === "itens" ? (um ? "Item" : "Itens") : um ? "Chamado" : "Chamados";
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <label htmlFor="arquivo" className={rotulo}>
          Arquivo CSV
        </label>
        <input
          id="arquivo"
          type="file"
          accept=".csv,text/csv"
          className={campo}
          onChange={(evento) => conferir(evento.target.files?.[0])}
        />
      </div>
      {enviando && <p className="text-sm text-apoio">Conferindo…</p>}
      {previa?.erro && (
        <p role="alert" className="rounded-lg bg-erro-fundo px-3 py-2 text-sm text-erro">
          {previa.erro}
        </p>
      )}
      {previa?.previa && previa.previa.erros.length > 0 && (
        <div role="alert" className="rounded-lg bg-erro-fundo px-3 py-2 text-sm text-erro">
          <p className="font-medium">
            {previa.previa.erros.length} de {previa.previa.linhas} linhas com erro. Corrija o arquivo e escolha de novo.
          </p>
          <ul className="mt-1 list-disc pl-5">
            {previa.previa.erros.map((erro) => (
              <li key={`${erro.linha}-${erro.mensagem}`}>
                Linha {erro.linha}: {erro.mensagem}
              </li>
            ))}
          </ul>
        </div>
      )}
      {previa?.previa && previa.previa.erros.length === 0 && (
        <div className="flex flex-col items-start gap-3">
          <p role="status" className="rounded-lg bg-sucesso-fundo px-3 py-2 text-sm text-sucesso">
            {previa.previa.linhas} {nome} sem erros. Confira e importe.
          </p>
          <button type="button" disabled={enviando} onClick={gravar} className={botaoPrimario}>
            Importar {previa.previa.linhas} {nome}
          </button>
        </div>
      )}
      {resultado?.erro && (
        <p role="alert" className="rounded-lg bg-erro-fundo px-3 py-2 text-sm text-erro">
          {resultado.erro}
        </p>
      )}
      {resultado?.ok && (
        <p role="status" className="rounded-lg bg-sucesso-fundo px-3 py-2 text-sm text-sucesso">
          {resultado.ok}
        </p>
      )}
    </div>
  );
}
