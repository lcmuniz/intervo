CREATE TABLE "anexos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"sequencia" serial NOT NULL,
	"chamado_id" uuid NOT NULL,
	"comentario_id" uuid,
	"autor_id" uuid NOT NULL,
	"nome_original" text NOT NULL,
	"tipo" text NOT NULL,
	"tamanho" integer NOT NULL,
	"chave" text NOT NULL,
	"criado_em" timestamp with time zone NOT NULL,
	CONSTRAINT "anexos_chave_unique" UNIQUE("chave")
);
--> statement-breakpoint
ALTER TABLE "anexos" ADD CONSTRAINT "anexos_chamado_id_chamados_id_fk" FOREIGN KEY ("chamado_id") REFERENCES "public"."chamados"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "anexos" ADD CONSTRAINT "anexos_comentario_id_comentarios_id_fk" FOREIGN KEY ("comentario_id") REFERENCES "public"."comentarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "anexos" ADD CONSTRAINT "anexos_autor_id_usuarios_id_fk" FOREIGN KEY ("autor_id") REFERENCES "public"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "anexos_chamado" ON "anexos" USING btree ("chamado_id");--> statement-breakpoint
CREATE INDEX "anexos_comentario" ON "anexos" USING btree ("comentario_id");