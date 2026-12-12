ALTER TABLE "chamados" ADD COLUMN "homologado_em" timestamp with time zone;--> statement-breakpoint
-- Chamados que já estavam Concluídos antes de existir a homologação continuam Concluídos.
UPDATE "chamados" c SET "homologado_em" = now()
WHERE c."situacao" = 'em_analise'
  AND EXISTS (SELECT 1 FROM "itens" i WHERE i."chamado_id" = c."id" AND i."cancelado_em" IS NULL)
  AND NOT EXISTS (
    SELECT 1 FROM "itens" i
    WHERE i."chamado_id" = c."id" AND i."cancelado_em" IS NULL AND i."status" <> 'concluido'
  );
