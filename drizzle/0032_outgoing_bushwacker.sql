CREATE TABLE "epicos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"projeto_id" uuid NOT NULL,
	"numero" integer NOT NULL,
	"titulo" text NOT NULL,
	"descricao" text NOT NULL,
	"encerrado_em" timestamp with time zone,
	"criado_em" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "itens" ADD COLUMN "epico_id" uuid;--> statement-breakpoint
ALTER TABLE "epicos" ADD CONSTRAINT "epicos_projeto_id_projetos_id_fk" FOREIGN KEY ("projeto_id") REFERENCES "public"."projetos"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "epicos_projeto_numero" ON "epicos" USING btree ("projeto_id","numero");--> statement-breakpoint
ALTER TABLE "itens" ADD CONSTRAINT "itens_epico_id_epicos_id_fk" FOREIGN KEY ("epico_id") REFERENCES "public"."epicos"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "itens_epico" ON "itens" USING btree ("epico_id");