CREATE TABLE "tokens_de_api" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"usuario_id" uuid NOT NULL,
	"nome" text NOT NULL,
	"token_hash" text NOT NULL,
	"escrita" boolean NOT NULL,
	"criado_em" timestamp with time zone NOT NULL,
	"ultimo_uso_em" timestamp with time zone,
	CONSTRAINT "tokens_de_api_token_hash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
ALTER TABLE "tokens_de_api" ADD CONSTRAINT "tokens_de_api_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "tokens_de_api_usuario" ON "tokens_de_api" USING btree ("usuario_id");