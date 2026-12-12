ALTER TABLE "projetos" ADD COLUMN "duracao_da_sprint_em_semanas" integer DEFAULT 2 NOT NULL;--> statement-breakpoint
ALTER TABLE "projetos" ADD COLUMN "dia_de_inicio_da_sprint" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "chamados" ADD COLUMN "numero" integer;--> statement-breakpoint
WITH numerados AS (
  SELECT id, ROW_NUMBER() OVER (PARTITION BY projeto_id ORDER BY aberto_em ASC, id ASC) AS seq
  FROM "chamados"
)
UPDATE "chamados" SET "numero" = numerados.seq FROM numerados WHERE "chamados"."id" = numerados.id;--> statement-breakpoint
ALTER TABLE "chamados" ALTER COLUMN "numero" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "sprints" ADD COLUMN "numero" integer;--> statement-breakpoint
WITH numeradas AS (
  SELECT id, ROW_NUMBER() OVER (PARTITION BY projeto_id ORDER BY inicio ASC, criado_em ASC, id ASC) AS seq
  FROM "sprints"
)
UPDATE "sprints"
SET "numero" = numeradas.seq, "nome" = 'Sprint #' || numeradas.seq
FROM numeradas
WHERE "sprints"."id" = numeradas.id;--> statement-breakpoint
ALTER TABLE "sprints" ALTER COLUMN "numero" SET NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "chamados_projeto_numero" ON "chamados" USING btree ("projeto_id","numero");--> statement-breakpoint
CREATE UNIQUE INDEX "sprints_projeto_numero" ON "sprints" USING btree ("projeto_id","numero");
