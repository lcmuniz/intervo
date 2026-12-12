CREATE TABLE "alteracoes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"sequencia" serial NOT NULL,
	"chamado_id" uuid,
	"item_id" uuid,
	"comentario_id" uuid,
	"campo" text NOT NULL,
	"valor_anterior" text,
	"valor_novo" text,
	"autor_id" uuid NOT NULL,
	"em" timestamp with time zone NOT NULL,
	CONSTRAINT "alteracoes_um_alvo" CHECK (("alteracoes"."chamado_id" IS NULL) <> ("alteracoes"."item_id" IS NULL))
);
--> statement-breakpoint
ALTER TABLE "alteracoes" ADD CONSTRAINT "alteracoes_chamado_id_chamados_id_fk" FOREIGN KEY ("chamado_id") REFERENCES "public"."chamados"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "alteracoes" ADD CONSTRAINT "alteracoes_item_id_itens_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."itens"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "alteracoes" ADD CONSTRAINT "alteracoes_comentario_id_comentarios_id_fk" FOREIGN KEY ("comentario_id") REFERENCES "public"."comentarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "alteracoes" ADD CONSTRAINT "alteracoes_autor_id_usuarios_id_fk" FOREIGN KEY ("autor_id") REFERENCES "public"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "alteracoes_chamado_sequencia" ON "alteracoes" USING btree ("chamado_id","sequencia");--> statement-breakpoint
CREATE INDEX "alteracoes_item_sequencia" ON "alteracoes" USING btree ("item_id","sequencia");