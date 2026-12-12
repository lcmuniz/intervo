ALTER TYPE "public"."papel" ADD VALUE 'externo';--> statement-breakpoint
ALTER TYPE "public"."situacao_do_chamado" ADD VALUE 'recebido' BEFORE 'aberto';--> statement-breakpoint
ALTER TABLE "chamados" ADD COLUMN "codigo_de_acompanhamento" text;--> statement-breakpoint
ALTER TABLE "comentarios" ADD COLUMN "para_o_solicitante" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "chamados" ADD CONSTRAINT "chamados_codigo_de_acompanhamento_unique" UNIQUE("codigo_de_acompanhamento");