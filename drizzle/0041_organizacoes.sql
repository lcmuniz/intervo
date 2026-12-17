CREATE TYPE "public"."situacao_da_assinatura" AS ENUM('dedicada', 'teste', 'ativa', 'inadimplente', 'suspensa');--> statement-breakpoint
CREATE TABLE "organizacoes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nome" text NOT NULL,
	"slug" text NOT NULL,
	"situacao" "situacao_da_assinatura" NOT NULL,
	"criada_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "organizacoes_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
ALTER TABLE "usuarios" DROP CONSTRAINT "usuarios_email_unique";--> statement-breakpoint
ALTER TABLE "usuarios" DROP CONSTRAINT "usuarios_username_unique";--> statement-breakpoint
-- tudo o que já existe vai para uma Organização dedicada; o nome vem de ORGANIZACAO_NOME no preparar-banco
INSERT INTO "organizacoes" ("nome", "slug", "situacao") VALUES ('Minha organização', 'minha-organizacao', 'dedicada');--> statement-breakpoint
ALTER TABLE "projetos" ADD COLUMN "organizacao_id" uuid;--> statement-breakpoint
ALTER TABLE "usuarios" ADD COLUMN "organizacao_id" uuid;--> statement-breakpoint
UPDATE "projetos" SET "organizacao_id" = (SELECT "id" FROM "organizacoes");--> statement-breakpoint
UPDATE "usuarios" SET "organizacao_id" = (SELECT "id" FROM "organizacoes");--> statement-breakpoint
ALTER TABLE "projetos" ALTER COLUMN "organizacao_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "usuarios" ALTER COLUMN "organizacao_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "projetos" ADD CONSTRAINT "projetos_organizacao_id_organizacoes_id_fk" FOREIGN KEY ("organizacao_id") REFERENCES "public"."organizacoes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "usuarios" ADD CONSTRAINT "usuarios_organizacao_id_organizacoes_id_fk" FOREIGN KEY ("organizacao_id") REFERENCES "public"."organizacoes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "usuarios_email_de_conta" ON "usuarios" USING btree ("email") WHERE "usuarios"."papel" <> 'externo';--> statement-breakpoint
CREATE UNIQUE INDEX "usuarios_username_de_conta" ON "usuarios" USING btree ("username") WHERE "usuarios"."papel" <> 'externo';--> statement-breakpoint
CREATE UNIQUE INDEX "usuarios_email_externo" ON "usuarios" USING btree ("organizacao_id","email") WHERE "usuarios"."papel" = 'externo';--> statement-breakpoint
CREATE UNIQUE INDEX "usuarios_username_externo" ON "usuarios" USING btree ("organizacao_id","username") WHERE "usuarios"."papel" = 'externo';