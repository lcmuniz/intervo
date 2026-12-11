CREATE TYPE "public"."situacao_da_sprint" AS ENUM('planejada', 'ativa', 'encerrada');--> statement-breakpoint
CREATE TABLE "sprints" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"projeto_id" uuid NOT NULL,
	"nome" text NOT NULL,
	"inicio" date NOT NULL,
	"fim" date NOT NULL,
	"situacao" "situacao_da_sprint" DEFAULT 'planejada' NOT NULL,
	"criado_em" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "itens" ADD COLUMN "sprint_id" uuid;--> statement-breakpoint
ALTER TABLE "sprints" ADD CONSTRAINT "sprints_projeto_id_projetos_id_fk" FOREIGN KEY ("projeto_id") REFERENCES "public"."projetos"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "sprints_projeto" ON "sprints" USING btree ("projeto_id");--> statement-breakpoint
CREATE UNIQUE INDEX "sprints_uma_ativa_por_projeto" ON "sprints" USING btree ("projeto_id") WHERE "sprints"."situacao" = 'ativa';--> statement-breakpoint
ALTER TABLE "itens" ADD CONSTRAINT "itens_sprint_id_sprints_id_fk" FOREIGN KEY ("sprint_id") REFERENCES "public"."sprints"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "itens_sprint" ON "itens" USING btree ("sprint_id");