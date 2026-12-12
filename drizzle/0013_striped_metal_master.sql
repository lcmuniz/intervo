CREATE TYPE "public"."tipo_de_notificacao" AS ENUM('chamado_aberto', 'status_alterado', 'comentario_publico', 'comentario_interno', 'item_atribuido');--> statement-breakpoint
CREATE TABLE "notificacoes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"usuario_id" uuid NOT NULL,
	"projeto_id" uuid NOT NULL,
	"chamado_id" uuid,
	"item_id" uuid,
	"autor_id" uuid NOT NULL,
	"tipo" "tipo_de_notificacao" NOT NULL,
	"titulo" text NOT NULL,
	"detalhe" text,
	"link" text NOT NULL,
	"lida_em" timestamp with time zone,
	"criado_em" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "notificacoes" ADD CONSTRAINT "notificacoes_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notificacoes" ADD CONSTRAINT "notificacoes_projeto_id_projetos_id_fk" FOREIGN KEY ("projeto_id") REFERENCES "public"."projetos"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notificacoes" ADD CONSTRAINT "notificacoes_chamado_id_chamados_id_fk" FOREIGN KEY ("chamado_id") REFERENCES "public"."chamados"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notificacoes" ADD CONSTRAINT "notificacoes_item_id_itens_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."itens"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notificacoes" ADD CONSTRAINT "notificacoes_autor_id_usuarios_id_fk" FOREIGN KEY ("autor_id") REFERENCES "public"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "notificacoes_usuario_criado_em" ON "notificacoes" USING btree ("usuario_id","criado_em");--> statement-breakpoint
CREATE INDEX "notificacoes_usuario_nao_lidas" ON "notificacoes" USING btree ("usuario_id") WHERE "notificacoes"."lida_em" IS NULL;