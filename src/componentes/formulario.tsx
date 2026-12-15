"use client";

import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import type { EstadoDaAcao } from "@/servidor/acao";
import { CopiarTexto } from "./copiar-texto";
import { botaoDePerigo, botaoPrimario, botaoSecundario } from "./estilos";
import { useFecharJanela } from "./janela";

/** Formulário ligado a uma ação de servidor, com mensagem de erro ou de sucesso e botão que desabilita durante o envio. */
export function Formulario({
  acao,
  enviar,
  descricaoDoBotao,
  classeDoBotao = botaoPrimario,
  className = "flex flex-col gap-4",
  confirmar,
  limparAoConcluir = true,
  children,
}: {
  acao: (estado: EstadoDaAcao, formulario: FormData) => Promise<EstadoDaAcao>;
  enviar: string;
  /** Nome acessível do botão quando o texto sozinho é ambíguo, como "Desativar" em uma lista. */
  descricaoDoBotao?: string;
  classeDoBotao?: string;
  className?: string;
  /**
   * Para o que não dá para desfazer: o primeiro clique só mostra esta frase,
   * com a consequência, e os botões Confirmar e Voltar. Nada é enviado antes.
   */
  confirmar?: string;
  /** Se falso, mantém os valores preenchidos após salvar (útil em telas de edição/configuração). */
  limparAoConcluir?: boolean;
  children?: React.ReactNode;
}) {
  const [estado, acaoDoFormulario, enviando] = useActionState(acao, {});
  const [confirmando, setConfirmando] = useState(false);
  const formulario = useRef<HTMLFormElement>(null);
  const gatilho = useRef<HTMLButtonElement>(null);
  // texto digitado e ainda não enviado: sair da página pede confirmação ao navegador
  const [alterado, setAlterado] = useState(false);
  useEffect(() => {
    if (!alterado) return;
    const avisar = (evento: BeforeUnloadEvent) => evento.preventDefault();
    window.addEventListener("beforeunload", avisar);
    return () => window.removeEventListener("beforeunload", avisar);
  }, [alterado]);

  // Só limpa os campos quando deu certo: em caso de erro, o que a pessoa escreveu fica.
  const fecharJanela = useFecharJanela();
  const inicial = useRef(estado);
  useEffect(() => {
    if (estado.ok && limparAoConcluir) formulario.current?.reset();
    // dentro de uma Janela, o envio que deu certo a fecha
    if (fecharJanela && estado !== inicial.current && !estado.erro) {
      if (limparAoConcluir) formulario.current?.reset();
      fecharJanela();
    }
  }, [estado, fecharJanela, limparAoConcluir]);

  const mensagens = (
    <>
      {estado.erro && (
        <p role="alert" className="rounded-lg bg-erro-fundo px-3 py-2 text-sm text-erro">
          {estado.erro}
        </p>
      )}
      {estado.ok && (
        <div role="status" className="rounded-lg bg-sucesso-fundo px-3 py-2 text-sm text-sucesso">
          {estado.ok}
          {estado.copiar && <CopiarTexto key={estado.copiar} texto={estado.copiar} />}
        </div>
      )}
    </>
  );

  return (
    <form
      ref={formulario}
      action={acaoDoFormulario}
      // Enviar por aqui, e não pela `action`, evita que o React limpe o formulário a cada envio.
      onSubmit={(evento) => {
        evento.preventDefault();
        const dados = new FormData(evento.currentTarget);
        setConfirmando(false);
        setAlterado(false);
        startTransition(() => acaoDoFormulario(dados));
      }}
      onInput={(evento) => {
        const campo = evento.target;
        if (campo instanceof HTMLTextAreaElement || (campo instanceof HTMLInputElement && campo.type === "text")) {
          setAlterado(true);
        }
      }}
      className={className}
    >
      {children}
      {mensagens}
      {confirmar && confirmando ? (
        <div role="group" aria-label={`Confirmar: ${descricaoDoBotao ?? enviar}`} className="flex max-w-sm flex-col gap-2">
          <p className="text-sm text-pretty text-tinta">{confirmar}</p>
          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              // o foco segue para a confirmação, que substituiu o botão clicado
              autoFocus
              aria-label={`Confirmar: ${descricaoDoBotao ?? enviar}`}
              className={botaoDePerigo}
            >
              Confirmar
            </button>
            <button
              type="button"
              className={botaoSecundario}
              onClick={() => {
                setConfirmando(false);
                // devolve o foco ao botão que abriu a confirmação
                requestAnimationFrame(() => gatilho.current?.focus());
              }}
            >
              Voltar
            </button>
          </div>
        </div>
      ) : (
        <button
          ref={gatilho}
          type={confirmar ? "button" : "submit"}
          disabled={enviando}
          aria-busy={enviando}
          aria-label={descricaoDoBotao}
          className={classeDoBotao}
          onClick={confirmar ? () => setConfirmando(true) : undefined}
        >
          {enviando ? "Enviando…" : enviar}
        </button>
      )}
    </form>
  );
}
