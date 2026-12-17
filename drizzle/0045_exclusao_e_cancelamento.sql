ALTER TABLE "organizacoes" ADD COLUMN "acesso_ate" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "organizacoes" ADD COLUMN "suspensa_em" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "organizacoes" ADD COLUMN "aviso_de_exclusao_em" timestamp with time zone;--> statement-breakpoint
-- quem já estava suspensa começa a contar o prazo de guarda agora
UPDATE "organizacoes" SET "suspensa_em" = now() WHERE "situacao" = 'suspensa';
