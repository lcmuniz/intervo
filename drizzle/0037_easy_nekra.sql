CREATE TYPE "public"."situacao_da_entrega" AS ENUM('pendente', 'entregue', 'falhou');--> statement-breakpoint
CREATE TABLE "entregas_de_webhook_de_saida" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"webhook_id" uuid NOT NULL,
	"chamado_id" uuid NOT NULL,
	"evento" text NOT NULL,
	"corpo" text NOT NULL,
	"situacao" "situacao_da_entrega" DEFAULT 'pendente' NOT NULL,
	"tentativas" integer DEFAULT 0 NOT NULL,
	"proxima_tentativa_em" timestamp with time zone NOT NULL,
	"ultimo_codigo" integer,
	"ultimo_erro" text,
	"criada_em" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "webhooks_de_saida" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"projeto_id" uuid NOT NULL,
	"url" text NOT NULL,
	"eventos" text[] NOT NULL,
	"segredo" text NOT NULL,
	"criado_por_id" uuid NOT NULL,
	"criado_em" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "entregas_de_webhook_de_saida" ADD CONSTRAINT "entregas_de_webhook_de_saida_webhook_id_webhooks_de_saida_id_fk" FOREIGN KEY ("webhook_id") REFERENCES "public"."webhooks_de_saida"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "entregas_de_webhook_de_saida" ADD CONSTRAINT "entregas_de_webhook_de_saida_chamado_id_chamados_id_fk" FOREIGN KEY ("chamado_id") REFERENCES "public"."chamados"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "webhooks_de_saida" ADD CONSTRAINT "webhooks_de_saida_projeto_id_projetos_id_fk" FOREIGN KEY ("projeto_id") REFERENCES "public"."projetos"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "webhooks_de_saida" ADD CONSTRAINT "webhooks_de_saida_criado_por_id_usuarios_id_fk" FOREIGN KEY ("criado_por_id") REFERENCES "public"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "entregas_de_saida_fila" ON "entregas_de_webhook_de_saida" USING btree ("situacao","proxima_tentativa_em");--> statement-breakpoint
CREATE INDEX "entregas_de_saida_webhook" ON "entregas_de_webhook_de_saida" USING btree ("webhook_id","criada_em");--> statement-breakpoint
CREATE INDEX "webhooks_de_saida_projeto" ON "webhooks_de_saida" USING btree ("projeto_id");