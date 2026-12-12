"use client";

import { useState } from "react";
import {
  calcularFimDaSprint,
  ehDia,
  nomeDoDiaDaSemana,
} from "@/casos-de-uso/calendario-sprint";
import { Campo } from "@/componentes/campo";
import { Formulario } from "@/componentes/formulario";
import { acaoCriarSprint } from "./acoes";

export function FormularioNovaSprint({
  projetoId,
  sugestao,
}: {
  projetoId: string;
  sugestao: {
    numero: number;
    nome: string;
    inicio: string;
    fim: string;
    duracaoEmSemanas: number;
    diaDeInicio: number;
  };
}) {
  const [inicio, setInicio] = useState(sugestao.inicio);
  const [fim, setFim] = useState(sugestao.fim);
  const [fimEditadoManualmente, setFimEditadoManualmente] = useState(false);

  const semanasTexto =
    sugestao.duracaoEmSemanas === 1 ? "1 semana" : `${sugestao.duracaoEmSemanas} semanas`;

  return (
    <Formulario acao={acaoCriarSprint} enviar={`Criar ${sugestao.nome}`}>
      <input type="hidden" name="projetoId" value={projetoId} />
      <p className="text-sm text-apoio">
        Numeração automática: <strong className="font-semibold text-tinta">{sugestao.nome}</strong>.
        Datas sugeridas para cadência de {semanasTexto} com início em{" "}
        {nomeDoDiaDaSemana(sugestao.diaDeInicio).toLowerCase()}.
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo
          nome="inicio"
          titulo="Início"
          type="date"
          required
          value={inicio}
          onChange={(evento) => {
            const novoInicio = evento.target.value;
            setInicio(novoInicio);
            if (!fimEditadoManualmente && ehDia(novoInicio)) {
              setFim(calcularFimDaSprint(novoInicio, sugestao.duracaoEmSemanas));
            }
          }}
        />
        <Campo
          nome="fim"
          titulo="Fim"
          type="date"
          required
          value={fim}
          onChange={(evento) => {
            setFim(evento.target.value);
            setFimEditadoManualmente(true);
          }}
        />
      </div>
    </Formulario>
  );
}
