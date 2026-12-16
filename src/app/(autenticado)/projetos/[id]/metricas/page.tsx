import type { Metadata } from "next";
import { obterMetricas } from "@/casos-de-uso/metricas";
import { dia, nomeDoTipo } from "@/componentes/chamados";
import { cartao, tituloDeSecao } from "@/componentes/estilos";
import { CabecalhoDePagina, Vazio } from "@/componentes/pagina";
import { contexto } from "@/servidor/contexto";
import { carregarProjeto, ou404 } from "@/servidor/projeto";

export const metadata: Metadata = { title: "Métricas" };

const pontos = (valor: number) => (valor === 1 ? "1 ponto" : `${valor.toLocaleString("pt-BR")} pontos`);
const dias = (valor: number) =>
  `${valor.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} ${valor === 1 ? "dia" : "dias"}`;
const tabela = "mt-3 w-full text-left text-sm tabular-nums [&_td]:py-1.5 [&_th]:py-1.5 [&_th]:font-semibold";

/** Barras horizontais de uma série só: o nome à esquerda e o valor escrito no fim da barra. */
function Velocidade({ sprints }: { sprints: { nome: string; pontos: number; semPontos: number }[] }) {
  const maior = Math.max(1, ...sprints.map((sprint) => sprint.pontos));
  return (
    <ul className="mt-4 flex flex-col gap-2">
      {sprints.map((sprint) => (
        <li
          key={sprint.nome}
          className="grid grid-cols-[7rem_1fr] items-center gap-3 text-sm"
          title={`${sprint.nome}: ${pontos(sprint.pontos)}`}
        >
          <span className="truncate">{sprint.nome}</span>
          <span className="flex items-center gap-2">
            <span
              className="h-4 rounded-r bg-teal-escuro"
              style={{ width: `${(sprint.pontos / maior) * 85}%` }}
            />
            <span className="shrink-0 tabular-nums">
              {sprint.pontos}
              {sprint.semPontos > 0 && (
                <span className="text-apoio"> + {sprint.semPontos} sem pontos</span>
              )}
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Linha dos pontos restantes sobre a linha ideal tracejada, com rótulo direto em cada uma. */
function GraficoDePontosRestantes({
  total,
  pontosPorDia,
}: {
  total: number;
  pontosPorDia: { dia: string; ideal: number; restantes: number | null }[];
}) {
  const largura = 640;
  const altura = 232;
  // topo e direita cabem o rótulo "Restante" no primeiro e no último dia
  const margem = { esquerda: 36, direita: 84, topo: 24, base: 28 };
  const util = { x: largura - margem.esquerda - margem.direita, y: altura - margem.topo - margem.base };
  const x = (i: number) => margem.esquerda + (pontosPorDia.length > 1 ? (i / (pontosPorDia.length - 1)) * util.x : 0);
  const y = (valor: number) => margem.topo + util.y - (total ? (valor / total) * util.y : 0);
  const reais = pontosPorDia.flatMap((ponto, i) => (ponto.restantes === null ? [] : [{ ...ponto, i, restantes: ponto.restantes }]));
  const ultimo = reais.at(-1);
  const linha = (pontosDaLinha: { x: number; y: number }[]) =>
    pontosDaLinha.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");

  return (
    <svg
      viewBox={`0 0 ${largura} ${altura}`}
      className="mt-4 w-full max-w-3xl"
      role="img"
      aria-label={`Pontos restantes: ${ultimo ? `${ultimo.restantes} de ${total} pontos restantes em ${dia(ultimo.dia)}` : "a Sprint ainda não começou"}`}
    >
      {[0, total].map((valor) => (
        <g key={valor}>
          <line x1={margem.esquerda} x2={margem.esquerda + util.x} y1={y(valor)} y2={y(valor)} className="stroke-linha" />
          <text x={margem.esquerda - 6} y={y(valor) + 4} textAnchor="end" className="fill-apoio text-[11px]">
            {valor}
          </text>
        </g>
      ))}
      <text x={margem.esquerda} y={altura - 8} className="fill-apoio text-[11px]">
        {dia(pontosPorDia[0].dia)}
      </text>
      <text x={margem.esquerda + util.x} y={altura - 8} textAnchor="end" className="fill-apoio text-[11px]">
        {dia(pontosPorDia.at(-1)!.dia)}
      </text>
      <path
        d={linha(pontosPorDia.map((ponto, i) => ({ x: x(i), y: y(ponto.ideal) })))}
        fill="none"
        strokeWidth={2}
        strokeDasharray="5 5"
        className="stroke-apoio"
      />
      <text x={x(pontosPorDia.length - 1) + 6} y={y(0) + 4} className="fill-apoio text-[11px]">
        Ideal
      </text>
      {reais.length > 0 && (
        <>
          <path
            d={linha(reais.map((ponto) => ({ x: x(ponto.i), y: y(ponto.restantes) })))}
            fill="none"
            strokeWidth={2}
            strokeLinejoin="round"
            className="stroke-teal-escuro"
          />
          {reais.map((ponto) => (
            <g key={ponto.dia}>
              {/* alvo maior que o marcador, para o título aparecer ao passar o mouse */}
              <circle cx={x(ponto.i)} cy={y(ponto.restantes)} r={10} fill="transparent">
                <title>{`${dia(ponto.dia)}: ${pontos(ponto.restantes)} restantes`}</title>
              </circle>
              <circle cx={x(ponto.i)} cy={y(ponto.restantes)} r={4} strokeWidth={2} className="fill-teal-escuro stroke-papel" />
            </g>
          ))}
          <text x={x(ultimo!.i) + 8} y={y(ultimo!.restantes) - 8} className="fill-tinta text-[11px] font-semibold">
            Restante: {ultimo!.restantes}
          </text>
        </>
      )}
    </svg>
  );
}

export default async function PaginaDeMetricas({ params }: { params: Promise<{ id: string }> }) {
  const { usuario, projeto } = await carregarProjeto((await params).id);
  const metricas = await ou404(obterMetricas(contexto(), usuario, projeto.id));

  return (
    <div className="mx-auto max-w-6xl">
      <CabecalhoDePagina titulo="Métricas" descricao="Só o Time vê esta página." />

      <section aria-labelledby="pontos-restantes" className={`mt-6 ${cartao}`}>
        <h2 id="pontos-restantes" className={tituloDeSecao}>
          Pontos restantes{metricas.pontosRestantes && `: ${metricas.pontosRestantes.nome}`}
        </h2>
        {!metricas.pontosRestantes ? (
          <p className="mt-2 text-apoio">Não há Sprint ativa neste Projeto no momento.</p>
        ) : metricas.pontosRestantes.total === 0 ? (
          <p className="mt-2 text-apoio">Nenhum Item com pontos nesta Sprint.</p>
        ) : (
          <>
            <GraficoDePontosRestantes total={metricas.pontosRestantes.total} pontosPorDia={metricas.pontosRestantes.dias} />
            <details className="mt-2 text-sm">
              <summary className="cursor-pointer text-apoio">Ver como tabela</summary>
              <table className={tabela}>
                <thead>
                  <tr>
                    <th>Dia</th>
                    <th>Restantes</th>
                    <th>Ideal</th>
                  </tr>
                </thead>
                <tbody>
                  {metricas.pontosRestantes.dias.map((ponto) => (
                    <tr key={ponto.dia}>
                      <td>{dia(ponto.dia)}</td>
                      <td>{ponto.restantes ?? "–"}</td>
                      <td>{ponto.ideal.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          </>
        )}
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section aria-labelledby="velocidade" className={cartao}>
          <h2 id="velocidade" className={tituloDeSecao}>
            Velocidade
          </h2>
          <p className="text-sm text-apoio">Pontos concluídos em cada Sprint encerrada.</p>
          {metricas.velocidade.length === 0 ? (
            <p className="mt-3 text-apoio">Nenhuma Sprint encerrada ainda.</p>
          ) : (
            <Velocidade sprints={metricas.velocidade} />
          )}
        </section>

        <section aria-labelledby="tempo-de-ciclo" className={cartao}>
          <h2 id="tempo-de-ciclo" className={tituloDeSecao}>
            Tempo de ciclo
          </h2>
          <p className="text-sm text-apoio">Da abertura do Chamado até a entrega para homologação.</p>
          {metricas.tempoDeCiclo.length === 0 ? (
            <div className="mt-3">
              <Vazio>Nenhum Chamado chegou à homologação ainda.</Vazio>
            </div>
          ) : (
            <table className={tabela}>
              <thead>
                <tr>
                  <th>Tipo</th>
                  <th>Chamados</th>
                  <th>Mediana</th>
                  <th>85% em até</th>
                </tr>
              </thead>
              <tbody>
                {metricas.tempoDeCiclo.map((linha) => (
                  <tr key={linha.tipo}>
                    <td>{nomeDoTipo[linha.tipo]}</td>
                    <td>{linha.quantidade}</td>
                    <td>{dias(linha.mediana)}</td>
                    <td>{dias(linha.p85)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <p className="mt-4 text-sm">
            <span className="font-semibold">Nota média da homologação:</span>{" "}
            {metricas.notaMedia
              ? `${metricas.notaMedia.media.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} de 5 (${metricas.notaMedia.quantidade} ${metricas.notaMedia.quantidade === 1 ? "avaliação" : "avaliações"})`
              : "nenhuma avaliação ainda"}
          </p>
        </section>
      </div>
    </div>
  );
}
