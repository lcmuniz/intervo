"use client";

import { useEffect, useId, useRef, useState } from "react";
import { extrairMencoes } from "@/casos-de-uso/mencoes";

export type PessoaMencionavel = { username: string; nome: string; negocio: boolean };

const MAXIMO_DE_SUGESTOES = 6;
// o "@" sendo digitado logo antes do cursor, com o começo do username
const MENCAO_EM_CURSO = /(?:^|[^\w@.])@([a-z0-9._-]*)$/i;

/**
 * Textarea de comentário que sugere pessoas do Projeto ao digitar "@". Pelo teclado: setas
 * escolhem, Enter ou Tab confirmam e Esc fecha. Avisa quando uma menção não vai notificar
 * ninguém: username desconhecido, ou Usuário de negócio citado em Comentário interno.
 */
export function CampoDeComentario({
  pessoas,
  sempreInterno = false,
  ...props
}: React.ComponentProps<"textarea"> & {
  pessoas: PessoaMencionavel[];
  /** No Item todo comentário é interno: o negócio não é sugerido. */
  sempreInterno?: boolean;
}) {
  const campo = useRef<HTMLTextAreaElement>(null);
  const lista = useId();
  const [consulta, setConsulta] = useState<string | null>(null);
  const [ativa, setAtiva] = useState(0);
  const [texto, setTexto] = useState(String(props.defaultValue ?? ""));
  const [marcadoInterno, setMarcadoInterno] = useState(false);
  const interno = sempreInterno || marcadoInterno;

  // o aviso depende da caixa "Comentário interno" do mesmo formulário
  useEffect(() => {
    const formulario = campo.current?.form;
    if (!formulario) return;
    const aoMudar = (evento: Event) => {
      const alvo = evento.target;
      if (alvo instanceof HTMLInputElement && alvo.name === "interno") setMarcadoInterno(alvo.checked);
    };
    // o formulário é limpo depois de publicar
    const aoLimpar = () => {
      setTexto("");
      setMarcadoInterno(false);
    };
    formulario.addEventListener("change", aoMudar);
    formulario.addEventListener("reset", aoLimpar);
    return () => {
      formulario.removeEventListener("change", aoMudar);
      formulario.removeEventListener("reset", aoLimpar);
    };
  }, []);

  const sugestoes =
    consulta === null
      ? []
      : pessoas
          .filter(
            (pessoa) =>
              !(sempreInterno && pessoa.negocio) &&
              (pessoa.username.startsWith(consulta) || pessoa.nome.toLowerCase().includes(consulta)),
          )
          .slice(0, MAXIMO_DE_SUGESTOES);
  const aberta = sugestoes.length > 0;

  function acompanharCursor() {
    const textarea = campo.current!;
    setTexto(textarea.value);
    const antes = textarea.value.slice(0, textarea.selectionStart);
    const encontro = textarea.selectionStart === textarea.selectionEnd && antes.match(MENCAO_EM_CURSO);
    setConsulta(encontro ? encontro[1].toLowerCase() : null);
    setAtiva(0);
  }

  function escolher(pessoa: PessoaMencionavel) {
    const textarea = campo.current!;
    const cursor = textarea.selectionStart;
    const inicio = cursor - (consulta?.length ?? 0);
    const inserido = `${pessoa.username} `;
    textarea.setRangeText(inserido, inicio, cursor, "end");
    setTexto(textarea.value);
    setConsulta(null);
    textarea.focus();
  }

  function aoTeclar(evento: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (!aberta) return;
    if (evento.key === "ArrowDown" || evento.key === "ArrowUp") {
      evento.preventDefault();
      const passo = evento.key === "ArrowDown" ? 1 : -1;
      setAtiva((atual) => (atual + passo + sugestoes.length) % sugestoes.length);
    } else if (evento.key === "Enter" || evento.key === "Tab") {
      evento.preventDefault();
      escolher(sugestoes[ativa]);
    } else if (evento.key === "Escape") {
      evento.preventDefault();
      setConsulta(null);
    }
  }

  const citados = extrairMencoes(texto);
  const desconhecidos = citados.filter((username) => !pessoas.some((p) => p.username === username));
  const negocioNoInterno = interno
    ? pessoas.filter((p) => p.negocio && citados.includes(p.username))
    : [];
  const avisos = [
    ...desconhecidos.map((username) => `@${username} não é ninguém deste Projeto e não será notificado.`),
    ...negocioNoInterno.map(
      (pessoa) => `${pessoa.nome} não vê Comentários internos e não será notificado.`,
    ),
  ];

  return (
    <div className="relative">
      <textarea
        ref={campo}
        {...props}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={aberta}
        aria-controls={lista}
        aria-activedescendant={aberta ? `${lista}-${ativa}` : undefined}
        onInput={acompanharCursor}
        onClick={acompanharCursor}
        onKeyDown={aoTeclar}
        onKeyUp={(evento) => {
          if (evento.key === "ArrowLeft" || evento.key === "ArrowRight") acompanharCursor();
        }}
        onBlur={() => setConsulta(null)}
      />
      <ul
        id={lista}
        role="listbox"
        aria-label="Pessoas para citar"
        hidden={!aberta}
        className="absolute z-10 mt-1 w-full max-w-sm overflow-hidden rounded-lg border border-linha bg-papel shadow-lg"
      >
        {sugestoes.map((pessoa, i) => (
          <li
            key={pessoa.username}
            id={`${lista}-${i}`}
            role="option"
            aria-selected={i === ativa}
            // mousedown, e não click, para escolher antes de o textarea perder o foco
            onMouseDown={(evento) => {
              evento.preventDefault();
              escolher(pessoa);
            }}
            className={`cursor-pointer px-3 py-2 text-sm ${i === ativa ? "bg-andamento-fundo" : ""}`}
          >
            <span className="font-medium">{pessoa.nome}</span>{" "}
            <span className="text-apoio">@{pessoa.username}</span>
          </li>
        ))}
      </ul>
      {avisos.length > 0 && (
        <ul className="mt-1.5 text-sm text-aviso" aria-live="polite">
          {avisos.map((aviso) => (
            <li key={aviso}>{aviso}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
