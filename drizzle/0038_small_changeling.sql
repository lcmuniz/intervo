ALTER TYPE "public"."tipo_de_evento" ADD VALUE 'lembrete_de_homologacao';--> statement-breakpoint
CREATE TABLE "automacoes" (
	"projeto_id" uuid NOT NULL,
	"regra" text NOT NULL,
	"ligada" boolean NOT NULL,
	"parametros" jsonb NOT NULL,
	"alterada_por_id" uuid NOT NULL,
	"alterada_em" timestamp with time zone NOT NULL,
	CONSTRAINT "automacoes_projeto_id_regra_pk" PRIMARY KEY("projeto_id","regra")
);
--> statement-breakpoint
ALTER TABLE "automacoes" ADD CONSTRAINT "automacoes_projeto_id_projetos_id_fk" FOREIGN KEY ("projeto_id") REFERENCES "public"."projetos"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "automacoes" ADD CONSTRAINT "automacoes_alterada_por_id_usuarios_id_fk" FOREIGN KEY ("alterada_por_id") REFERENCES "public"."usuarios"("id") ON DELETE no action ON UPDATE no action;