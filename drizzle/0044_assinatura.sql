CREATE TABLE "eventos_do_asaas" (
	"id" text PRIMARY KEY NOT NULL,
	"tipo" text NOT NULL,
	"recebido_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "faturas" (
	"asaas_id" text PRIMARY KEY NOT NULL,
	"organizacao_id" uuid NOT NULL,
	"valor_em_centavos" integer NOT NULL,
	"vencimento" text NOT NULL,
	"situacao" text NOT NULL,
	"url" text
);
--> statement-breakpoint
ALTER TABLE "organizacoes" ADD COLUMN "asaas_cliente_id" text;--> statement-breakpoint
ALTER TABLE "organizacoes" ADD COLUMN "asaas_assinatura_id" text;--> statement-breakpoint
ALTER TABLE "organizacoes" ADD COLUMN "vencida_desde" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "faturas" ADD CONSTRAINT "faturas_organizacao_id_organizacoes_id_fk" FOREIGN KEY ("organizacao_id") REFERENCES "public"."organizacoes"("id") ON DELETE cascade ON UPDATE no action;