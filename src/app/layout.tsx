import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-jakarta",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "Intervo", template: "%s | Intervo" },
  description: "Chamados, Backlog e Sprints dos Projetos.",
};

// a barra do navegador no celular continua o cabeçalho branco
export const viewport: Viewport = { themeColor: "#ffffff" };

export default function LayoutRaiz({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${jakarta.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col bg-fundo font-sans text-tinta">{children}</body>
    </html>
  );
}
