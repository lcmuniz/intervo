import type { Usuario } from "../src/casos-de-uso/acesso";
import { abrirChamado } from "../src/casos-de-uso/chamados";
import type { Contexto } from "../src/casos-de-uso/contexto";
import { criarItem } from "../src/casos-de-uso/itens";
import { criarProjeto, vincularUsuario } from "../src/casos-de-uso/projetos";
import { aceitarChamado } from "../src/casos-de-uso/triagem";

/** Montagem de situações comuns, sempre pelos casos de uso. */
export function cenario(ctx: Contexto, administrador: () => Promise<Usuario>) {
  return {
    /** Um Projeto público com as pessoas dadas vinculadas a ele. */
    async projetoCom(nome: string, ...pessoas: Usuario[]) {
      const admin = await administrador();
      const projeto = await criarProjeto(ctx, admin, { nome, descricao: "", publico: true });
      for (const pessoa of pessoas) {
        await vincularUsuario(ctx, admin, { usuarioId: pessoa.id, projetoId: projeto.id });
      }
      return projeto;
    },

    /** Um Chamado da solicitante, já aceito na Triagem (Em análise). Devolve o id. */
    async chamadoAceito(solicitante: Usuario, projetoId: string, titulo = "Erro ao emitir guia") {
      const { id } = await abrirChamado(ctx, solicitante, {
        projetoId,
        titulo,
        descricao: "Tela em branco.",
        tipo: "problema",
        urgencia: "alta",
      });
      await aceitarChamado(ctx, await administrador(), id);
      return id;
    },

    /** Um Item criado pelo Administrador. Devolve o id. */
    async item(projetoId: string, titulo: string, chamadoId?: string) {
      const { id } = await criarItem(ctx, await administrador(), {
        projetoId,
        chamadoId,
        titulo,
        descricao: "",
        tipo: "historia",
      });
      return id;
    },
  };
}
