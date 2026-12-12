import "server-only";
import nodemailer from "nodemailer";
import type { Correio } from "@/casos-de-uso/contexto";

/** SMTP quando SMTP_URL está definida; caso contrário imprime o e-mail no terminal, para desenvolvimento. */
export function criarCorreio(): Correio {
  const url = process.env.SMTP_URL;
  if (!url) {
    // o texto impresso contém links de senha: em produção só é permitido com opt-in explícito (rede interna sem SMTP)
    if (process.env.NODE_ENV === "production" && process.env.EMAIL_OPCIONAL !== "true") {
      throw new Error("SMTP_URL não definida. Em produção o envio de e-mail é obrigatório.");
    }
    return {
      async enviar({ para, assunto, texto }) {
        console.log(`\n[e-mail não enviado: SMTP_URL ausente]\nPara: ${para}\nAssunto: ${assunto}\n\n${texto}\n`);
      },
    };
  }
  const transporte = nodemailer.createTransport(url);
  return {
    async enviar({ para, assunto, texto }) {
      await transporte.sendMail({
        from: process.env.EMAIL_REMETENTE,
        to: para,
        subject: assunto,
        text: texto,
      });
    },
  };
}
