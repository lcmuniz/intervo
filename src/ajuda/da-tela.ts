import type { IdDoTopico } from "./topicos";

// do mais específico para o mais geral: vale a primeira regra que casar
const REGRAS: [RegExp, IdDoTopico][] = [
  [/^\/$/, "projetos"],
  [/^\/notificacoes$/, "notificacoes"],
  [/^\/busca$/, "busca"],
  [/^\/painel$/, "painel"],
  [/^\/triagem$/, "triagem"],
  [/^\/(usuarios|assinatura)$/, "usuarios"],
  [/^\/conta$/, "conta"],
  [/^\/projetos\/[^/]+$/, "chamados"],
  [/^\/projetos\/[^/]+\/arquivos$/, "arquivos"],
  [/^\/projetos\/[^/]+\/chamados\/(novo|[^/]+\/editar)$/, "abrir-chamado"],
  [/^\/projetos\/[^/]+\/chamados\/[^/]+$/, "chamado"],
  [/^\/projetos\/[^/]+\/progresso$/, "progresso"],
  [/^\/projetos\/[^/]+\/backlog$/, "backlog"],
  [/^\/projetos\/[^/]+\/itens\//, "item"],
  [/^\/projetos\/[^/]+\/epicos(\/|$)/, "epicos"],
  [/^\/projetos\/[^/]+\/sprints$/, "sprints"],
  [/^\/projetos\/[^/]+\/quadro$/, "quadro"],
  [/^\/projetos\/[^/]+\/metricas$/, "metricas"],
  [/^\/projetos\/[^/]+\/configuracoes$/, "configuracoes"],
  [/^\/projetos\/[^/]+\/importar$/, "importar"],
  [/^\/projetos\/[^/]+\/pessoas$/, "pessoas"],
  [/^\/(entrar(\/|$)|criar-conta$|confirmar-email$)/, "entrar"],
  [/^\/(esqueci-senha|definir-senha)$/, "senha"],
  [/^\/duas-etapas$/, "duas-etapas"],
  [/^(\/o\/[^/]+)?\/abrir-chamado$/, "chamado-externo"],
  [/^\/acompanhar\/[^/]+$/, "acompanhar"],
];

/** O tópico de ajuda da tela neste endereço, ou null quando ela não tem um (como a própria ajuda). */
export const topicoDaTela = (caminho: string): IdDoTopico | null =>
  REGRAS.find(([regra]) => regra.test(caminho))?.[1] ?? null;
