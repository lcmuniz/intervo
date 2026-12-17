import "server-only";
import type { Armazenamento, Contexto, Correio, Limite, LimitesDeTentativas } from "@/casos-de-uso/contexto";
import { LIMITES_PADRAO } from "@/casos-de-uso/tentativas";
import { criarDb, type Db } from "@/db";
import { armazenamentoEmDisco, limitesDeAnexo } from "./armazenamento";
import { cobrancaAsaasDaConfiguracao } from "./asaas";
import { armazenamentoS3DaConfiguracao } from "./armazenamento-s3";
import { criarCorreio } from "./correio";
import { usaKeycloak } from "./keycloak";
import { segredoDaAplicacao } from "./segredo-da-aplicacao";
import { clienteDeWebhook } from "./webhooks";

function limite(variavel: string, padrao: Limite): Limite {
  const maximo = Number(process.env[variavel]);
  return Number.isInteger(maximo) && maximo > 0 ? { ...padrao, maximo } : padrao;
}

const limitesDeTentativas: LimitesDeTentativas = {
  loginPorUsuario: limite("LIMITE_LOGIN_POR_USUARIO", LIMITES_PADRAO.loginPorUsuario),
  loginPorOrigem: limite("LIMITE_LOGIN_POR_ORIGEM", LIMITES_PADRAO.loginPorOrigem),
  redefinicaoPorUsuario: limite("LIMITE_REDEFINICAO_POR_USUARIO", LIMITES_PADRAO.redefinicaoPorUsuario),
  redefinicaoPorOrigem: limite("LIMITE_REDEFINICAO_POR_ORIGEM", LIMITES_PADRAO.redefinicaoPorOrigem),
  chamadoExternoPorEmail: limite("LIMITE_CHAMADO_EXTERNO_POR_EMAIL", LIMITES_PADRAO.chamadoExternoPorEmail),
  chamadoExternoPorOrigem: limite("LIMITE_CHAMADO_EXTERNO_POR_ORIGEM", LIMITES_PADRAO.chamadoExternoPorOrigem),
  apiPorToken: limite("LIMITE_API_POR_TOKEN", LIMITES_PADRAO.apiPorToken),
};

// Em desenvolvimento o módulo é recarregado a cada alteração; guardar no global evita abrir um pool por recarga.
const guardado = globalThis as { intervoDb?: Db; intervoCorreio?: Correio; intervoArmazenamento?: Armazenamento };

const modoDemo = process.env.MODO_DEMO === "true";
const cobranca = cobrancaAsaasDaConfiguracao();

// na demonstração ninguém recebe e-mail: os endereços são de pessoas de exemplo
const correioDaDemo: Correio = { enviar: async () => {} };
const limitesDeAnexoDaDemo = { ...limitesDeAnexo, tamanhoMaximoEmBytes: 1_000_000, tamanhoMaximoDoPdfEmBytes: undefined };

export function contexto(): Contexto {
  guardado.intervoDb ??= criarDb(process.env.DATABASE_URL!);
  guardado.intervoCorreio ??= modoDemo ? correioDaDemo : criarCorreio();
  // com ANEXOS_S3_BUCKET os anexos vão para o bucket; sem ela, para o disco
  guardado.intervoArmazenamento ??= armazenamentoS3DaConfiguracao() ?? armazenamentoEmDisco;
  return {
    db: guardado.intervoDb,
    agora: () => new Date(),
    correio: guardado.intervoCorreio,
    urlBase: process.env.APP_URL ?? "http://localhost:3000",
    armazenamento: guardado.intervoArmazenamento,
    limitesDeAnexo: modoDemo ? limitesDeAnexoDaDemo : limitesDeAnexo,
    segredoDaAplicacao: segredoDaAplicacao(),
    limitesDeTentativas,
    webhooks: modoDemo ? undefined : clienteDeWebhook,
    loginPeloKeycloak: !modoDemo && usaKeycloak(),
    modoDemo,
    // instalação com cadastro público não usa Keycloak: ele vale para uma Organização só
    cadastroPublico: !modoDemo && !usaKeycloak() && process.env.CADASTRO_PUBLICO === "true",
    cobranca: modoDemo ? undefined : cobranca,
  };
}
