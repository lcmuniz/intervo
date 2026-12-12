/** Dados que o preparo do banco cria e os testes usam. Só existem no banco de ponta a ponta, recriado a cada execução. */
export const PORTA = 3211;
export const URL_DO_BANCO = (
  process.env.DATABASE_URL ?? "postgres://intervo:intervo@127.0.0.1:5442/intervo"
).replace(/\/[^/]+$/, "/intervo_e2e");

export const SENHA = "senha-de-teste-e2e";

/** Sessão do Administrador, criada pelo preparo: ele tem duas etapas e o login dele pediria código. */
export const ARQUIVO_DA_SESSAO_DO_ADMIN = "./dados/e2e/sessao-do-admin";

export const pessoas = {
  admin: { email: "admin@e2e.teste", nome: "Ana Admin" },
  davi: { email: "davi@e2e.teste", nome: "Davi Dev" },
  nina: { email: "nina@e2e.teste", nome: "Nina Negócio" },
} as const;

export const projetos = {
  doNegocio: "Projeto do percurso do negócio",
  doTime: "Projeto do percurso do Time",
} as const;
