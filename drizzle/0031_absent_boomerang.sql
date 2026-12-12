ALTER TYPE "public"."tipo_de_notificacao" ADD VALUE 'meta_perto';--> statement-breakpoint
ALTER TYPE "public"."tipo_de_notificacao" ADD VALUE 'meta_estourada';--> statement-breakpoint
CREATE TABLE "avisos_de_meta" (
	"chamado_id" uuid NOT NULL,
	"meta" text NOT NULL,
	"nivel" text NOT NULL,
	"inicio" timestamp with time zone NOT NULL,
	CONSTRAINT "avisos_de_meta_chamado_id_meta_nivel_inicio_pk" PRIMARY KEY("chamado_id","meta","nivel","inicio")
);
--> statement-breakpoint
ALTER TABLE "projetos" ADD COLUMN "horas_de_resposta_alta" integer DEFAULT 4 NOT NULL;--> statement-breakpoint
ALTER TABLE "projetos" ADD COLUMN "horas_de_entrega_alta" integer DEFAULT 72 NOT NULL;--> statement-breakpoint
ALTER TABLE "projetos" ADD COLUMN "horas_de_resposta_media" integer DEFAULT 24 NOT NULL;--> statement-breakpoint
ALTER TABLE "projetos" ADD COLUMN "horas_de_entrega_media" integer DEFAULT 240 NOT NULL;--> statement-breakpoint
ALTER TABLE "projetos" ADD COLUMN "horas_de_resposta_baixa" integer DEFAULT 72 NOT NULL;--> statement-breakpoint
ALTER TABLE "projetos" ADD COLUMN "horas_de_entrega_baixa" integer DEFAULT 720 NOT NULL;--> statement-breakpoint
ALTER TABLE "avisos_de_meta" ADD CONSTRAINT "avisos_de_meta_chamado_id_chamados_id_fk" FOREIGN KEY ("chamado_id") REFERENCES "public"."chamados"("id") ON DELETE no action ON UPDATE no action;