ALTER TABLE "comentarios" ALTER COLUMN "chamado_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "comentarios" ADD COLUMN "item_id" uuid;--> statement-breakpoint
ALTER TABLE "comentarios" ADD CONSTRAINT "comentarios_item_id_itens_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."itens"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "comentarios_item_sequencia" ON "comentarios" USING btree ("item_id","sequencia");--> statement-breakpoint
ALTER TABLE "comentarios" ADD CONSTRAINT "comentarios_um_alvo" CHECK (("comentarios"."chamado_id" IS NULL) <> ("comentarios"."item_id" IS NULL));--> statement-breakpoint
ALTER TABLE "comentarios" ADD CONSTRAINT "comentarios_do_item_internos" CHECK ("comentarios"."item_id" IS NULL OR "comentarios"."interno");