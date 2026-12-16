import path from "node:path";
import { defineConfig } from "@playwright/test";

// Refaz as imagens da ajuda (public/ajuda) a partir do banco de exemplo: pnpm ajuda:capturas
const raiz = path.resolve(__dirname, "..");
const PORTA = 3212;
const url = `http://localhost:${PORTA}`;
const banco = process.env.DATABASE_URL ?? "postgres://intervo:intervo@127.0.0.1:5442/intervo";

export default defineConfig({
  testDir: ".",
  outputDir: "../test-results",
  workers: 1,
  timeout: 60_000,
  reporter: "list",
  use: { baseURL: url, viewport: { width: 1280, height: 800 }, locale: "pt-BR" },
  webServer: {
    command: `tsx scripts/semear-exemplo.mts && next build && NODE_OPTIONS="--require ./capturas/relogio.cjs" next start -p ${PORTA}`,
    cwd: raiz,
    url: `${url}/entrar`,
    timeout: 240_000,
    reuseExistingServer: false,
    env: {
      DATABASE_URL: banco.replace(/\/[^/]+$/, "/intervo_exemplo"),
      EXEMPLO_SESSOES: "./dados/ajuda/sessoes.json",
      APP_URL: url,
      ANEXOS_DIR: "./dados/anexos-ajuda",
      SMTP_URL: "smtp://127.0.0.1:1",
      SEGREDO_DA_APLICACAO: "segredo-das-capturas",
      // vazio vence o .env local: aqui a entrada é por senha
      KEYCLOAK_URL: "",
    },
  },
});
