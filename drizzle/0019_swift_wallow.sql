CREATE TABLE "tentativas" (
	"id" serial PRIMARY KEY NOT NULL,
	"chave" text NOT NULL,
	"em" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE INDEX "tentativas_chave_em" ON "tentativas" USING btree ("chave","em");--> statement-breakpoint
CREATE INDEX "tentativas_em" ON "tentativas" USING btree ("em");