import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "src") } },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    globalSetup: "./testes/preparar-banco.ts",
    // todos os arquivos usam o mesmo banco de teste
    fileParallelism: false,
  },
});
