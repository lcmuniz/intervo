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

export class AcessoNegado extends ErroDeNegocio {
  constructor() {
    super("Você não tem permissão para fazer isso.");
  }
}
