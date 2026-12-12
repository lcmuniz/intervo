ALTER TABLE "usuarios" ADD COLUMN "resumo_diario" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "usuarios" ADD COLUMN "ultimo_resumo_ate" timestamp with time zone;