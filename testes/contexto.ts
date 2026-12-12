import { sql } from "drizzle-orm";
import { afterAll, beforeEach } from "vitest";
import type { Contexto, Mensagem } from "../src/casos-de-uso/contexto";
import { criarDb } from "../src/db";
import { urlTeste } from "./url";

const INICIO = "2026-01-05T12:00:00Z";

/**
 * Contexto de teste com PostgreSQL real. Antes de cada teste esvazia todas as
 * tabelas e a caixa de e-mails, e deixa o relógio sob controle do teste.
 */
export function contextoDeTeste() {
  const db = criarDb(urlTeste);
  let instante = new Date(INICIO);
  const enviados: Mensagem[] = [];
  let envioFalha = false;
  const arquivos = new Map<string, Uint8Array>();

  beforeEach(async () => {
    instante = new Date(INICIO);
    enviados.length = 0;
    envioFalha = false;
    arquivos.clear();
    await db.execute(sql`
      DO $$ DECLARE t text; BEGIN
        FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
          EXECUTE format('TRUNCATE TABLE %I CASCADE', t);
        END LOOP;
      END $$;
    `);
  });
  afterAll(() => db.$client.end());

  const ctx: Contexto = {
    db,
    agora: () => instante,
    correio: {
      async enviar(mensagem) {
        if (envioFalha) throw new Error("SMTP fora do ar");
        enviados.push(mensagem);
      },
    },
    urlBase: "https://intervo.teste",
    armazenamento: {
      async gravar(chave, dados) {
        arquivos.set(chave, dados);
      },
      async ler(chave) {
        const dados = arquivos.get(chave);
        if (!dados) throw new Error(`Arquivo ausente: ${chave}`);
        return dados;
      },
    },
    // limite pequeno de propósito: os testes não precisam de arquivos grandes para estourá-lo
    limitesDeAnexo: {
      tamanhoMaximoEmBytes: 1000,
      tiposAceitos: ["image/png", "application/pdf", "text/plain"],
    },
    segredoDaAplicacao: "segredo-dos-testes",
  };
  return {
    ctx,
    /** E-mails enviados no teste atual, do mais antigo ao mais novo. */
    enviados,
    /** Nomes dos arquivos gravados no armazenamento no teste atual. */
    chavesGravadas: () => [...arquivos.keys()],
    /** Faz todo envio de e-mail falhar até o fim do teste. */
    derrubarCorreio() {
      envioFalha = true;
    },
    avancarHoras(horas: number) {
      instante = new Date(instante.getTime() + horas * 60 * 60 * 1000);
    },
    avancarDias(dias: number) {
      instante = new Date(instante.getTime() + dias * 24 * 60 * 60 * 1000);
    },
  };
}
