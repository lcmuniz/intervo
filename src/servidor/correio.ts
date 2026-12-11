import "server-only";
import nodemailer from "nodemailer";
import type { Correio } from "@/casos-de-uso/contexto";

/** SMTP quando SMTP_URL está definida; caso contrário imprime o e-mail no terminal, para desenvolvimento. */
export function criarCorreio(): Correio {
  const url = process.env.SMTP_URL;
  if (!url) {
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
