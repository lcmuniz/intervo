import { and, eq, inArray, ne } from "drizzle-orm";
import type { TipoDeChamado, TipoDeItem, Urgencia } from "@/db/esquema";
import { usuarios, vinculos } from "@/db/esquema";
import { nomeDaUrgencia, nomeDoTipo } from "@/componentes/chamados";
import { nomeDoTipoDeItem } from "@/componentes/itens";
import { daOrganizacaoDoProjeto, exigirGestor, type Usuario } from "./acesso";
import { inserirChamado, validarConteudo, validarTipo } from "./chamados";
import { type Contexto, ErroDeNegocio } from "./contexto";
import { inserirItem, validarItem } from "./itens";
import { exigirAcessoAoProjeto } from "./projetos";
import { normalizarEmail } from "./segredos";

/**
 * Importação por CSV, no formato da exportação. A primeira coluna do cabeçalho diz o que o
 * arquivo traz: "Número" para Chamados, "Item" para Itens. Colunas de status, datas e
 * números de origem são ignoradas: Chamados entram como Aberto e Itens no Backlog, com a
 * numeração seguindo a do Projeto.
 */
const COLUNAS = {
  chamados: ["Título", "Descrição", "Tipo", "Urgência", "E-mail do Solicitante"],
  itens: ["Título", "Tipo"],
} as const;

export type TipoDeImportacao = keyof typeof COLUNAS;
export type ErroDeLinha = { linha: number; mensagem: string };

const pelaEtiqueta = <T extends string>(nomes: Record<T, string>, valor: string) =>
  (Object.keys(nomes) as T[]).find((chave) => nomes[chave].toLowerCase() === valor.trim().toLowerCase());

type Preparado =
  | { tipo: "chamados"; registros: Parameters<typeof inserirChamado>[3][]; solicitantes: Usuario[] }
  | { tipo: "itens"; registros: Awaited<ReturnType<typeof validarItem>>[] };

async function preparar(ctx: Contexto, projetoId: string, tabela: string[][]) {
  const [cabecalho = [], ...linhas] = tabela;
  const tipo: TipoDeImportacao | null =
    cabecalho[0] === "Número" ? "chamados" : cabecalho[0] === "Item" ? "itens" : null;
  if (!tipo) {
    throw new ErroDeNegocio('O arquivo não está no formato da exportação: a primeira coluna deve ser "Número" (Chamados) ou "Item" (Itens).');
  }
  const faltando = COLUNAS[tipo].filter((coluna) => !cabecalho.includes(coluna));
  if (faltando.length) throw new ErroDeNegocio(`Faltam as colunas: ${faltando.join(", ")}.`);
  if (linhas.length === 0) throw new ErroDeNegocio("O arquivo não tem linhas para importar.");

  const valor = (linha: string[], coluna: string) => linha[cabecalho.indexOf(coluna)] ?? "";
  const erros: ErroDeLinha[] = [];
  // o cabeçalho é a linha 1
  const comCada = async <R>(validar: (linha: string[]) => Promise<R> | R) => {
    const registros: R[] = [];
    for (const [indice, linha] of linhas.entries()) {
      try {
        registros.push(await validar(linha));
      } catch (erro) {
        if (!(erro instanceof ErroDeNegocio)) throw erro;
        erros.push({ linha: indice + 2, mensagem: erro.message });
      }
    }
    return registros;
  };

  if (tipo === "itens") {
    const registros = await comCada((linha) => {
      const tipoDoItem = pelaEtiqueta(nomeDoTipoDeItem, valor(linha, "Tipo"));
      const pontos = valor(linha, "Pontos").trim();
      return validarItem(ctx, projetoId, {
        titulo: valor(linha, "Título"),
        descricao: valor(linha, "Descrição"),
        tipo: tipoDoItem ?? ("" as TipoDeItem),
        pontos: pontos ? Number(pontos) : null,
      });
    });
    return { erros, preparado: { tipo, registros } satisfies Preparado };
  }

  // Solicitantes: Usuários de negócio ativos e vinculados ao Projeto, achados pelo e-mail
  const emails = [...new Set(linhas.map((linha) => normalizarEmail(valor(linha, "E-mail do Solicitante"))))];
  const candidatos = await ctx.db
    .select({ id: usuarios.id, organizacaoId: usuarios.organizacaoId, email: usuarios.email, username: usuarios.username, nome: usuarios.nome, papel: usuarios.papel, ativo: usuarios.ativo, vinculado: vinculos.projetoId })
    .from(usuarios)
    .leftJoin(vinculos, and(eq(vinculos.usuarioId, usuarios.id), eq(vinculos.projetoId, projetoId)))
    .where(and(inArray(usuarios.email, emails), ne(usuarios.papel, "externo"), daOrganizacaoDoProjeto(projetoId)));
  const porEmail = new Map(candidatos.map((pessoa) => [pessoa.email, pessoa]));
  const solicitantes: Usuario[] = [];
  const registros = await comCada((linha) => {
    const email = normalizarEmail(valor(linha, "E-mail do Solicitante"));
    const pessoa = porEmail.get(email);
    if (!email) throw new ErroDeNegocio("Informe o e-mail do Solicitante.");
    if (!pessoa) throw new ErroDeNegocio(`Nenhuma pessoa cadastrada com o e-mail ${email}.`);
    if (pessoa.papel !== "negocio" || !pessoa.ativo || !pessoa.vinculado) {
      throw new ErroDeNegocio(`${email} não é Usuário de negócio ativo e vinculado ao Projeto.`);
    }
    const conteudo = validarConteudo({
      titulo: valor(linha, "Título"),
      descricao: valor(linha, "Descrição"),
      urgencia: pelaEtiqueta(nomeDaUrgencia, valor(linha, "Urgência")) ?? ("" as Urgencia),
    });
    const tipoDoChamado = validarTipo(pelaEtiqueta(nomeDoTipo, valor(linha, "Tipo")) ?? ("" as TipoDeChamado));
    solicitantes.push(pessoa);
    return { ...conteudo, tipo: tipoDoChamado, projetoId };
  });
  return { erros, preparado: { tipo, registros, solicitantes } satisfies Preparado };
}

async function exigirGestorNoProjeto(ctx: Contexto, ator: Usuario, projetoId: string) {
  exigirGestor(ator);
  const projeto = await exigirAcessoAoProjeto(ctx, ator, projetoId);
  if (projeto.arquivadoEm) throw new ErroDeNegocio("Este Projeto está arquivado.");
}

/** A prévia: quantas linhas e os erros de cada uma, sem gravar nada. */
export async function conferirImportacao(ctx: Contexto, ator: Usuario, projetoId: string, tabela: string[][]) {
  await exigirGestorNoProjeto(ctx, ator, projetoId);
  const { erros, preparado } = await preparar(ctx, projetoId, tabela);
  return { tipo: preparado.tipo, linhas: tabela.length - 1, erros };
}

/** Grava tudo numa transação. Qualquer linha com erro recusa o arquivo inteiro. */
export async function importar(ctx: Contexto, ator: Usuario, projetoId: string, tabela: string[][]) {
  await exigirGestorNoProjeto(ctx, ator, projetoId);
  const { erros, preparado } = await preparar(ctx, projetoId, tabela);
  if (erros.length) {
    throw new ErroDeNegocio(`O arquivo tem ${erros.length} ${erros.length === 1 ? "linha com erro" : "linhas com erro"}. Nada foi gravado.`);
  }
  await ctx.db.transaction(async (tx) => {
    if (preparado.tipo === "chamados") {
      for (const [indice, dados] of preparado.registros.entries()) {
        await inserirChamado(tx, ctx, preparado.solicitantes[indice], dados);
      }
    } else {
      for (const valores of preparado.registros) await inserirItem(tx, ctx, ator, projetoId, valores);
    }
  });
  return { tipo: preparado.tipo, criados: preparado.registros.length };
}
