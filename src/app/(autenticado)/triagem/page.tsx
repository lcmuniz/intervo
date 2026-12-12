import type { Metadata } from "next";
import { listarChamadosAguardandoTriagem } from "@/casos-de-uso/triagem";
import { nomeDaUrgencia } from "@/componentes/chamados";
import { LinhaDeChamado, listaDeLinhas } from "@/componentes/linha-de-chamado";
import { CabecalhoDePagina, Vazio } from "@/componentes/pagina";
import { Selo } from "@/componentes/status";
import { contexto } from "@/servidor/contexto";
import { ou404 } from "@/servidor/projeto";
import { exigirUsuario } from "@/servidor/sessao";

export const metadata: Metadata = { title: "Triagem" };

const tomDaUrgencia = { alta: "erro", media: "aviso", baixa: "neutro" } as const;

export default async function PaginaDeTriagem() {
  const ator = await exigirUsuario();
  const aguardando = await ou404(listarChamadosAguardandoTriagem(contexto(), ator));

  return (
    <div className="mx-auto max-w-6xl">
      <CabecalhoDePagina
        titulo="Triagem"
        descricao="Chamados Abertos dos seus Projetos, do que espera há mais tempo ao mais recente."
      />
      <div className="mt-6">
        {aguardando.length === 0 ? (
          <Vazio>Nenhum Chamado aguardando Triagem.</Vazio>
        ) : (
          <ul className={listaDeLinhas}>
            {aguardando.map((chamado) => (
              <LinhaDeChamado
                key={chamado.id}
                href={`/projetos/${chamado.projetoId}/chamados/${chamado.id}`}
                chamado={{ ...chamado, status: "aberto" }}
                projeto={chamado.projeto}
                selo={
                  <Selo tom={tomDaUrgencia[chamado.urgencia]}>
                    Urgência {nomeDaUrgencia[chamado.urgencia].toLowerCase()}
                  </Selo>
                }
              />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
