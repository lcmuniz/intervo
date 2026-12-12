ALTER TYPE "public"."tipo_de_evento" ADD VALUE 'mesclado';--> statement-breakpoint
ALTER TABLE "chamados" ADD COLUMN "mesclado_em" timestamp with time zone;