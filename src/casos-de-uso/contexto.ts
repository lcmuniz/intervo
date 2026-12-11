import type { Db } from "@/db";

export type Mensagem = { para: string; assunto: string; texto: string };

/** Envio de e-mail. Em produção é SMTP; nos testes, uma lista em memória. */
export type Correio = { enviar(mensagem: Mensagem): Promise<void> };

/** Dependências que todo caso de uso recebe. Nos testes, `agora` é controlado. */
export type Contexto = {
  db: Db;
  agora: () => Date;
  correio: Correio;
  /** Endereço público da aplicação, usado nos links enviados por e-mail. */
  urlBase: string;
};

/** Erro esperado, com mensagem que pode ser mostrada ao usuário. */
export class ErroDeNegocio extends Error {}

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** Ids chegam de formulários e endereços: um valor malformado não pode alcançar o banco. */
export const ehId = (valor: string) => UUID.test(valor);

export class NaoEncontrado extends ErroDeNegocio {
  /** `feminino` para "Sprint não encontrada." */
  constructor(oQue: string, feminino = false) {
    super(`${oQue} não ${feminino ? "encontrada" : "encontrado"}.`);
  }
}

export class AcessoNegado extends ErroDeNegocio {
  constructor() {
    super("Você não tem permissão para fazer isso.");
  }
}
