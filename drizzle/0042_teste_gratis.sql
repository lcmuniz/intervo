ALTER TABLE "organizacoes" ADD COLUMN "teste_ate" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "organizacoes" ADD COLUMN "aviso_do_teste" text;--> statement-breakpoint
ALTER TABLE "organizacoes" ADD COLUMN "termos_aceitos_em" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "organizacoes" ADD COLUMN "versao_dos_termos" text;--> statement-breakpoint
ALTER TABLE "organizacoes" ADD COLUMN "email_confirmado_em" timestamp with time zone;