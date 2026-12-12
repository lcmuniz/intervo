CREATE TABLE "bloqueios" (
	"item_id" uuid NOT NULL,
	"bloqueado_por_id" uuid NOT NULL,
	"criado_em" timestamp with time zone NOT NULL,
	CONSTRAINT "bloqueios_item_id_bloqueado_por_id_pk" PRIMARY KEY("item_id","bloqueado_por_id")
);
--> statement-breakpoint
ALTER TABLE "bloqueios" ADD CONSTRAINT "bloqueios_item_id_itens_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."itens"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bloqueios" ADD CONSTRAINT "bloqueios_bloqueado_por_id_itens_id_fk" FOREIGN KEY ("bloqueado_por_id") REFERENCES "public"."itens"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "bloqueios_bloqueado_por" ON "bloqueios" USING btree ("bloqueado_por_id");