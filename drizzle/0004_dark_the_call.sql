DROP INDEX "eventos_do_chamado_chamado_em";--> statement-breakpoint
ALTER TABLE "eventos_do_chamado" ADD COLUMN "sequencia" serial NOT NULL;--> statement-breakpoint
CREATE INDEX "eventos_do_chamado_chamado_sequencia" ON "eventos_do_chamado" USING btree ("chamado_id","sequencia");--> statement-breakpoint
-- Chamados abertos antes de existir a Linha do tempo ganham o evento de abertura.
INSERT INTO "eventos_do_chamado" ("chamado_id", "autor_id", "em", "status_novo")
SELECT c."id", c."solicitante_id", c."aberto_em", 'aberto'
FROM "chamados" c
WHERE NOT EXISTS (
  SELECT 1 FROM "eventos_do_chamado" e
  WHERE e."chamado_id" = c."id" AND e."status_anterior" IS NULL
);
