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
  /** Só quando o PDF tem limite diferente do geral. */
  tamanhoMaximoDoPdfEmBytes?: number;
  /** Tipos MIME aceitos, como "image/png". */
  tiposAceitos: string[];
};

/** Como os Webhooks de saída chegam à rede. Nos testes, um receptor falso. */
export type ClienteDeWebhook = {
  /** POST com tempo limite, sem seguir redirecionamentos. */
  enviar(url: string, init: { headers: Record<string, string>; body: string }): Promise<{ status: number; corpo: string }>;
  /** Endereços IP do nome, para recusar a rede interna antes de enviar. */
  resolver(nome: string): Promise<string[]>;
  /** Só em desenvolvimento: aceita http e endereços da rede local. */
  permitirRedeLocal: boolean;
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
  /** Ausente onde não se entregam Webhooks de saída, como os scripts de preparo. */
  webhooks?: ClienteDeWebhook;
  /** O Keycloak autentica no lugar da senha do Intervo, e nada que envolva senha funciona. Papel e vínculos seguem aqui. */
  loginPeloKeycloak?: boolean;
  /** Demonstração pública: entra-se por botão, sem senha, e contas, credenciais, e-mail, Webhooks e Git ficam desligados. */
  modoDemo?: boolean;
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
