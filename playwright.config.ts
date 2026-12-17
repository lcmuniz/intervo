import { defineConfig } from "@playwright/test";
import { PORTA, URL_DO_BANCO } from "./e2e/dados";

const url = `http://localhost:${PORTA}`;

export default defineConfig({
  testDir: "./e2e",
  // os percursos compartilham um banco: um de cada vez
  workers: 1,
  fullyParallel: false,
  timeout: 60_000,
  reporter: "list",
  use: { baseURL: url, trace: "retain-on-failure" },
  webServer: {
    // banco recriado e aplicação compilada a cada execução: os testes nunca veem dados de outra rodada
    command: `tsx scripts/preparar-e2e.mts && next build && next start -p ${PORTA}`,
    url: `${url}/entrar`,
    timeout: 180_000,
    reuseExistingServer: false,
    env: {
      DATABASE_URL: URL_DO_BANCO,
      APP_URL: url,
      ANEXOS_DIR: "./dados/anexos-e2e",
      // em produção o envio de e-mail é obrigatório; aqui ninguém escuta neste endereço,
      // então cada aviso falha na hora e fica só no log, sem afetar o percurso
      SMTP_URL: "smtp://127.0.0.1:1",
      SEGREDO_DA_APLICACAO: "segredo-dos-testes-e2e",
      // vazio vence o .env local: aqui a entrada é por senha
      KEYCLOAK_URL: "",
      CADASTRO_PUBLICO: "true",
    },
  },
});
