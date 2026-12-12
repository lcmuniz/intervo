"use client";

import { useEffect, useRef } from "react";
import { ehRoteiroIntacto, ROTEIRO_DE_PROBLEMA } from "@/casos-de-uso/roteiro-de-problema";

/**
 * Textarea da descrição. Com `roteiro`, ao escolher o tipo problema ela recebe o roteiro de
 * reprodução, desde que esteja vazia; ao trocar para outro tipo, o roteiro intacto sai. O
 * que a pessoa escreveu nunca é apagado.
 */
export function DescricaoDoChamado({
  roteiro,
  ...props
}: React.ComponentProps<"textarea"> & { roteiro: boolean }) {
  const campo = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const formulario = campo.current?.form;
    if (!roteiro || !formulario) return;
    function aoMudar(evento: Event) {
      const alvo = evento.target;
      const textarea = campo.current;
      if (!(alvo instanceof HTMLInputElement) || alvo.name !== "tipo" || !textarea) return;
      const intacta = !textarea.value.trim() || ehRoteiroIntacto(textarea.value);
      if (!intacta) return;
      textarea.value = alvo.value === "problema" ? ROTEIRO_DE_PROBLEMA : "";
    }
    formulario.addEventListener("change", aoMudar);
    return () => formulario.removeEventListener("change", aoMudar);
  }, [roteiro]);

  return <textarea ref={campo} {...props} />;
}
