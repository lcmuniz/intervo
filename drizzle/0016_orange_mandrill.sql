ALTER TYPE "public"."situacao_do_chamado" ADD VALUE 'cancelado';--> statement-breakpoint
ALTER TABLE "chamados" ADD COLUMN "cancelado_em" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "chamados" ADD COLUMN "cancelado_por_id" uuid;--> statement-breakpoint
ALTER TABLE "chamados" ADD COLUMN "motivo_do_cancelamento" text;--> statement-breakpoint
ALTER TABLE "chamados" ADD CONSTRAINT "chamados_cancelado_por_id_usuarios_id_fk" FOREIGN KEY ("cancelado_por_id") REFERENCES "public"."usuarios"("id") ON DELETE no action ON UPDATE no action;