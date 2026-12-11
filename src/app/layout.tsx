import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Intervo", template: "%s · Intervo" },
  description: "Chamados, Backlog e Sprints dos Projetos.",
};

export default function LayoutRaiz({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className="h-full antialiased">
      <body className="flex min-h-full flex-col bg-neutral-50 text-neutral-900">
        {children}
      </body>
    </html>
  );
}
