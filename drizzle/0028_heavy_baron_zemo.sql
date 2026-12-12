CREATE TABLE "entregas_de_webhook" (
	"projeto_id" uuid NOT NULL,
	"entrega" text NOT NULL,
	"recebida_em" timestamp with time zone NOT NULL,
	CONSTRAINT "entregas_de_webhook_projeto_id_entrega_pk" PRIMARY KEY("projeto_id","entrega")
);
--> statement-breakpoint
ALTER TABLE "itens" ADD COLUMN "numero" integer;--> statement-breakpoint
-- numera os Itens que já existem pela ordem de criação, dentro de cada Projeto
UPDATE "itens" SET "numero" = numerados.n FROM (
	SELECT "id", row_number() OVER (PARTITION BY "projeto_id" ORDER BY "criado_em", "id") AS n FROM "itens"
) AS numerados WHERE "itens"."id" = numerados."id";--> statement-breakpoint
ALTER TABLE "itens" ALTER COLUMN "numero" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "projetos" ADD COLUMN "segredo_do_webhook" text;--> statement-breakpoint
ALTER TABLE "entregas_de_webhook" ADD CONSTRAINT "entregas_de_webhook_projeto_id_projetos_id_fk" FOREIGN KEY ("projeto_id") REFERENCES "public"."projetos"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "itens_projeto_numero" ON "itens" USING btree ("projeto_id","numero");