import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Anexos chegam por ações de servidor, que por padrão aceitam só 1 MB.
    // Precisa cobrir ANEXOS_TAMANHO_MAXIMO_MB vezes o máximo de arquivos por envio (5).
    serverActions: { bodySizeLimit: "60mb" },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
