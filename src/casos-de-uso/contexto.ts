import type { Db } from "@/db";

export type Mensagem = { para: string; assunto: string; texto: string };

/** Envio de e-mail. Em produção é SMTP; nos testes, uma lista em memória. */
export type Correio = { enviar(mensagem: Mensagem): Promise<void> };

/** Onde ficam os bytes dos anexos. Em produção é o disco do servidor; nos testes, a memória. */
export type Armazenamento = {
  gravar(chave: string, dados: Uint8Array): Promise<void>;
  ler(chave: string): Promise<Uint8Array>;
};

/** Limites dos anexos, vindos da configuração do servidor. */
export type LimitesDeAnexo = {
  tamanhoMaximoEmBytes: number;
  /** Tipos MIME aceitos, como "image/png". */
  tiposAceitos: string[];
};

/** No máximo `maximo` tentativas dentro de `janelaMs`. */
export type Limite = { maximo: number; janelaMs: number };

export type LimitesDeTentativas = {
  loginPorUsuario: Limite;
  loginPorOrigem: Limite;
  redefinicaoPorUsuario: Limite;
  redefinicaoPorOrigem: Limite;
  chamadoExternoPorEmail: Limite;
  chamadoExternoPorOrigem: Limite;
  apiPorToken: Limite;
};

/** Dependências que todo caso de uso recebe. Nos testes, `agora` é controlado. */
export type Contexto = {
  db: Db;
  agora: () => Date;
  correio: Correio;
  /** Endereço público da aplicação, usado nos links enviados por e-mail. */
  urlBase: string;
  armazenamento: Armazenamento;
  limitesDeAnexo: LimitesDeAnexo;
  /** Chave da aplicação: assina carimbos e cifra os segredos da verificação em duas etapas. */
  segredoDaAplicacao: string;
  /** Ausente: valem os limites padrão de `tentativas.ts`. */
  limitesDeTentativas?: LimitesDeTentativas;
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
