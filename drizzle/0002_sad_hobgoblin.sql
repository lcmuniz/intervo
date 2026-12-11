CREATE TYPE "public"."situacao_do_chamado" AS ENUM('aberto', 'em_analise', 'recusado');--> statement-breakpoint
CREATE TYPE "public"."tipo_de_chamado" AS ENUM('problema', 'funcionalidade');--> statement-breakpoint
CREATE TYPE "public"."urgencia" AS ENUM('baixa', 'media', 'alta');--> statement-breakpoint
CREATE TABLE "chamados" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"projeto_id" uuid NOT NULL,
	"solicitante_id" uuid NOT NULL,
	"titulo" text NOT NULL,
	"descricao" text NOT NULL,
	"tipo" "tipo_de_chamado" NOT NULL,
	"urgencia" "urgencia" NOT NULL,
	"situacao" "situacao_do_chamado" DEFAULT 'aberto' NOT NULL,
	"aberto_em" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "chamados" ADD CONSTRAINT "chamados_projeto_id_projetos_id_fk" FOREIGN KEY ("projeto_id") REFERENCES "public"."projetos"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chamados" ADD CONSTRAINT "chamados_solicitante_id_usuarios_id_fk" FOREIGN KEY ("solicitante_id") REFERENCES "public"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "chamados_projeto_aberto_em" ON "chamados" USING btree ("projeto_id","aberto_em");