import { defineConfig } from "@playwright/test";

// A demonstração pública (MODO_DEMO), sobre o banco intervo_exemplo recriado pelo script de exemplo.
const PORTA = 3212;
const url = `http://localhost:${PORTA}`;
const banco = (process.env.DATABASE_URL ?? "postgres://intervo:intervo@127.0.0.1:5442/intervo").replace(/\/[^/]+$/, "/intervo_exemplo");

export default defineConfig({
  testDir: "./e2e-demo",
  workers: 1,
  timeout: 60_000,
  reporter: "list",
  use: { baseURL: url, trace: "retain-on-failure" },
  webServer: {
    command: `tsx scripts/semear-exemplo.mts && next build && next start -p ${PORTA}`,
    url: `${url}/entrar`,
    timeout: 240_000,
    reuseExistingServer: false,
    env: {
      MODO_DEMO: "true",
      DATABASE_URL: banco,
      APP_URL: url,
      ANEXOS_DIR: "./dados/anexos-demo",
      SEGREDO_DA_APLICACAO: "segredo-da-demo-e2e",
      KEYCLOAK_URL: "",
    },
  },
});
