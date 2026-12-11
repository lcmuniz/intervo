CREATE TYPE "public"."status_do_item" AS ENUM('a_fazer', 'em_andamento', 'em_revisao', 'concluido');--> statement-breakpoint
CREATE TYPE "public"."tipo_de_evento" AS ENUM('status', 'item_vinculado', 'item_desvinculado');--> statement-breakpoint
CREATE TYPE "public"."tipo_de_item" AS ENUM('historia', 'defeito', 'tarefa_tecnica');--> statement-breakpoint
CREATE TABLE "itens" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"projeto_id" uuid NOT NULL,
	"chamado_id" uuid,
	"titulo" text NOT NULL,
	"descricao" text NOT NULL,
	"tipo" "tipo_de_item" NOT NULL,
	"responsavel_id" uuid,
	"pontos" integer,
	"status" "status_do_item" DEFAULT 'a_fazer' NOT NULL,
	"ordem" integer NOT NULL,
	"cancelado_em" timestamp with time zone,
	"criado_em" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "eventos_do_chamado" ALTER COLUMN "status_novo" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "eventos_do_chamado" ADD COLUMN "tipo" "tipo_de_evento" DEFAULT 'status' NOT NULL;--> statement-breakpoint
ALTER TABLE "eventos_do_chamado" ADD COLUMN "item_id" uuid;--> statement-breakpoint
ALTER TABLE "itens" ADD CONSTRAINT "itens_projeto_id_projetos_id_fk" FOREIGN KEY ("projeto_id") REFERENCES "public"."projetos"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "itens" ADD CONSTRAINT "itens_chamado_id_chamados_id_fk" FOREIGN KEY ("chamado_id") REFERENCES "public"."chamados"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "itens" ADD CONSTRAINT "itens_responsavel_id_usuarios_id_fk" FOREIGN KEY ("responsavel_id") REFERENCES "public"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "itens_projeto_ordem" ON "itens" USING btree ("projeto_id","ordem");--> statement-breakpoint
CREATE INDEX "itens_chamado" ON "itens" USING btree ("chamado_id");--> statement-breakpoint
ALTER TABLE "eventos_do_chamado" ADD CONSTRAINT "eventos_do_chamado_item_id_itens_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."itens"("id") ON DELETE no action ON UPDATE no action;