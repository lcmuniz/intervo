ALTER TABLE "projetos" ADD COLUMN "publico" boolean DEFAULT false NOT NULL;--> statement-breakpoint
-- Os Projetos que já existiam aceitavam Chamados externos: continuam aceitando.
UPDATE "projetos" SET "publico" = true;
