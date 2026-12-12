import "server-only";
import type { Contexto, Correio, Limite, LimitesDeTentativas } from "@/casos-de-uso/contexto";
import { LIMITES_PADRAO } from "@/casos-de-uso/tentativas";
import { criarDb, type Db } from "@/db";
import { armazenamentoEmDisco, limitesDeAnexo } from "./armazenamento";
import { criarCorreio } from "./correio";
import { segredoDaAplicacao } from "./segredo-da-aplicacao";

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
};

// Em desenvolvimento o módulo é recarregado a cada alteração; guardar no global evita abrir um pool por recarga.
const guardado = globalThis as { intervoDb?: Db; intervoCorreio?: Correio };

export function contexto(): Contexto {
  guardado.intervoDb ??= criarDb(process.env.DATABASE_URL!);
  guardado.intervoCorreio ??= criarCorreio();
  return {
    db: guardado.intervoDb,
    agora: () => new Date(),
    correio: guardado.intervoCorreio,
    urlBase: process.env.APP_URL ?? "http://localhost:3000",
    armazenamento: armazenamentoEmDisco,
    limitesDeAnexo,
    segredoDaAplicacao: segredoDaAplicacao(),
    limitesDeTentativas,
  };
}
