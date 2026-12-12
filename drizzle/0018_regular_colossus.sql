CREATE TABLE "anexos_do_item" (
	"item_id" uuid NOT NULL,
	"anexo_id" uuid NOT NULL,
	CONSTRAINT "anexos_do_item_item_id_anexo_id_pk" PRIMARY KEY("item_id","anexo_id")
);
--> statement-breakpoint
ALTER TABLE "anexos_do_item" ADD CONSTRAINT "anexos_do_item_item_id_itens_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."itens"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "anexos_do_item" ADD CONSTRAINT "anexos_do_item_anexo_id_anexos_id_fk" FOREIGN KEY ("anexo_id") REFERENCES "public"."anexos"("id") ON DELETE no action ON UPDATE no action;