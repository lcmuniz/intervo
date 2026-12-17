import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { minhaAssinatura } from "@/casos-de-uso/assinatura";
import { DIAS_DE_GUARDA } from "@/casos-de-uso/exclusao";
import { PLANOS } from "@/casos-de-uso/planos";
import { Campo } from "@/componentes/campo";
import { botaoDePerigo, botaoSecundario, campo, link, tituloDeSecao } from "@/componentes/estilos";
import { Formulario } from "@/componentes/formulario";
import { CabecalhoDePagina } from "@/componentes/pagina";
import { contexto } from "@/servidor/contexto";
import { exigirUsuarioDaAssinatura } from "@/servidor/sessao";
import { acaoAssinar, acaoCancelarAssinatura, acaoTrocarPlano } from "./acoes";

export const metadata: Metadata = { title: "Assinatura" };

const NOME_DA_SITUACAO = {
  dedicada: "Instalação dedicada",
  teste: "Teste grátis",
  ativa: "Ativa",
  inadimplente: "Fatura vencida",
  suspensa: "Suspensa",
} as const;

const NOME_DA_FATURA: Record<string, string> = {
  pendente: "Em aberto",
  vencida: "Vencida",
  paga: "Paga",
  estornada: "Estornada",
  cancelada: "Cancelada",
};

const reais = (centavos: number) => (centavos / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const data = (dia: string) => dia.split("-").reverse().join("/");
const dataDoInstante = (instante: Date) => instante.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });

export default async function PaginaDaAssinatura() {
  const usuario = await exigirUsuarioDaAssinatura();
  if (usuario.papel !== "administrador") notFound();
  const a = await minhaAssinatura(contexto(), usuario);
  if (a.situacao === "dedicada") notFound();
  const podeAssinar = !a.temAssinatura || a.situacao === "teste" || a.situacao === "suspensa";
  const plano = PLANOS.find((p) => p.id === a.plano);

  return (
    <div className="mx-auto max-w-2xl">
      <CabecalhoDePagina
        titulo="Assinatura"
        descricao={`Situação: ${NOME_DA_SITUACAO[a.situacao]}${plano && !podeAssinar ? ` · Plano ${plano.nome}` : ""} · ${a.usuarios} usuário(s).`}
      />
      {a.situacao === "suspensa" && (
        <p role="alert" className="mt-6 rounded-lg bg-erro-fundo px-4 py-2 text-sm text-erro">
          O acesso da sua organização está suspenso. Os dados continuam guardados: assine ou pague a fatura em aberto
          para voltar a usar o Intervo.
        </p>
      )}

      {a.acessoAte && !a.temAssinatura && (
        <p role="status" className="mt-6 rounded-lg bg-fundo px-4 py-2 text-sm">
          Assinatura cancelada. O acesso segue até {dataDoInstante(a.acessoAte)}; depois a organização fica suspensa e,
          {DIAS_DE_GUARDA} dias mais tarde, os dados são apagados.
        </p>
      )}
      {a.situacao === "suspensa" && a.suspensaEm && (
        <p className="mt-3 text-sm">
          Sem Assinatura, os dados serão apagados em{" "}
          {dataDoInstante(new Date(a.suspensaEm.getTime() + DIAS_DE_GUARDA * 24 * 60 * 60 * 1000))}.
        </p>
      )}

      {a.temAssinatura && a.cobrancaDisponivel && (
        <section aria-labelledby="secao-plano" className="mt-8">
          <h2 id="secao-plano" className={tituloDeSecao}>
            Trocar de Plano
          </h2>
          <div className="mt-3">
            <Formulario acao={acaoTrocarPlano} enviar="Trocar Plano" classeDoBotao={botaoSecundario} limparAoConcluir={false}>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="novo-plano" className="text-sm font-medium">
                  Novo Plano
                </label>
                <select id="novo-plano" name="plano" required defaultValue="" className={campo}>
                  <option value="" disabled>
                    Escolha…
                  </option>
                  {PLANOS.filter((p) => p.id !== a.plano).map((p) => (
                    <option key={p.id} value={p.id} disabled={p.usuarios < a.usuarios}>
                      {p.nome}
                      {p.precoEmCentavos === null ? "" : `: ${reais(p.precoEmCentavos)} por mês`}
                    </option>
                  ))}
                </select>
                <p className="text-sm text-apoio">Vale a partir da próxima fatura.</p>
              </div>
            </Formulario>
          </div>
        </section>
      )}

      {podeAssinar && (
        <section aria-labelledby="secao-assinar" className="mt-8">
          <h2 id="secao-assinar" className={tituloDeSecao}>
            Assinar
          </h2>
          {a.cobrancaDisponivel ? (
            <div className="mt-3">
              <Formulario acao={acaoAssinar} enviar="Ir para o pagamento" limparAoConcluir={false}>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="plano" className="text-sm font-medium">
                    Plano
                  </label>
                  <select id="plano" name="plano" required defaultValue="" className={campo}>
                    <option value="" disabled>
                      Escolha…
                    </option>
                    {PLANOS.map((p) => (
                      <option key={p.id} value={p.id} disabled={p.usuarios < a.usuarios}>
                        {p.nome}
                        {p.precoEmCentavos === null ? "" : `: ${reais(p.precoEmCentavos)} por mês`}
                      </option>
                    ))}
                  </select>
                </div>
                <Campo
                  nome="cpfCnpj"
                  titulo="CPF ou CNPJ de quem paga"
                  required
                  maxLength={18}
                  inputMode="numeric"
                  autoComplete="off"
                  dica="O Asaas exige para emitir a cobrança. Você paga por Pix, boleto ou cartão na página do Asaas."
                />
              </Formulario>
            </div>
          ) : (
            <p className="mt-3 text-sm">A cobrança online não está configurada nesta instalação.</p>
          )}
        </section>
      )}

      {a.temAssinatura && a.cobrancaDisponivel && (
        <section aria-labelledby="secao-cancelar" className="mt-8">
          <h2 id="secao-cancelar" className={tituloDeSecao}>
            Cancelar Assinatura
          </h2>
          <div className="mt-3">
            <Formulario
              acao={acaoCancelarAssinatura}
              enviar="Cancelar Assinatura"
              classeDoBotao={botaoDePerigo}
              confirmar={`Nenhuma fatura nova será gerada. O acesso segue até o fim do período pago; depois a organização fica suspensa e, ${DIAS_DE_GUARDA} dias mais tarde, os dados são apagados.`}
            />
          </div>
        </section>
      )}

      <section aria-labelledby="secao-faturas" className="mt-8">
        <h2 id="secao-faturas" className={tituloDeSecao}>
          Faturas
        </h2>
        {a.faturas.length === 0 ? (
          <p className="mt-3 text-sm">Nenhuma fatura ainda.</p>
        ) : (
          <ul className="mt-3 divide-y divide-linha">
            {a.faturas.map((f) => (
              <li key={f.asaasId} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                <span>
                  Vence em {data(f.vencimento)} · {reais(f.valorEmCentavos)} · {NOME_DA_FATURA[f.situacao] ?? f.situacao}
                </span>
                {f.url && (f.situacao === "pendente" || f.situacao === "vencida") && (
                  <a href={f.url} className={link}>
                    Pagar
                  </a>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
