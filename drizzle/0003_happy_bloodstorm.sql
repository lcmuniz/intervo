CREATE TABLE "eventos_do_chamado" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"chamado_id" uuid NOT NULL,
	"autor_id" uuid NOT NULL,
	"em" timestamp with time zone NOT NULL,
	"status_anterior" text,
	"status_novo" text NOT NULL,
	"detalhe" text
);
--> statement-breakpoint
ALTER TABLE "chamados" ADD COLUMN "motivo_da_recusa" text;--> statement-breakpoint
ALTER TABLE "chamados" ADD COLUMN "duplicado_de_id" uuid;--> statement-breakpoint
ALTER TABLE "eventos_do_chamado" ADD CONSTRAINT "eventos_do_chamado_chamado_id_chamados_id_fk" FOREIGN KEY ("chamado_id") REFERENCES "public"."chamados"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "eventos_do_chamado" ADD CONSTRAINT "eventos_do_chamado_autor_id_usuarios_id_fk" FOREIGN KEY ("autor_id") REFERENCES "public"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "eventos_do_chamado_chamado_em" ON "eventos_do_chamado" USING btree ("chamado_id","em");--> statement-breakpoint
ALTER TABLE "chamados" ADD CONSTRAINT "chamados_duplicado_de_id_chamados_id_fk" FOREIGN KEY ("duplicado_de_id") REFERENCES "public"."chamados"("id") ON DELETE no action ON UPDATE no action;