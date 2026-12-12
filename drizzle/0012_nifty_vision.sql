ALTER TABLE "chamados" ADD COLUMN "homologado_por_id" uuid;--> statement-breakpoint
ALTER TABLE "chamados" ADD CONSTRAINT "chamados_homologado_por_id_usuarios_id_fk" FOREIGN KEY ("homologado_por_id") REFERENCES "public"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
UPDATE "chamados" c
SET "homologado_por_id" = COALESCE(
  (
    SELECT e.autor_id
    FROM "eventos_do_chamado" e
    WHERE e.chamado_id = c.id AND e.status_novo = 'concluido'
    ORDER BY e.sequencia DESC
    LIMIT 1
  ),
  c.solicitante_id
)
WHERE c.homologado_em IS NOT NULL AND c.homologado_por_id IS NULL;
