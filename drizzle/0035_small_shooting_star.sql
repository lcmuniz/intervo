-- Busca de texto completo: o português do Postgres, sem acento. Precisa da extensão unaccent (contrib).
CREATE EXTENSION IF NOT EXISTS unaccent;--> statement-breakpoint
CREATE TEXT SEARCH CONFIGURATION portugues_sem_acento (COPY = portuguese);--> statement-breakpoint
ALTER TEXT SEARCH CONFIGURATION portugues_sem_acento ALTER MAPPING FOR hword, hword_part, word WITH unaccent, portuguese_stem;--> statement-breakpoint
ALTER TABLE "chamados" ADD COLUMN "busca" "tsvector" GENERATED ALWAYS AS (setweight(to_tsvector('portugues_sem_acento'::regconfig, titulo), 'A') || setweight(to_tsvector('portugues_sem_acento'::regconfig, descricao), 'B')) STORED NOT NULL;--> statement-breakpoint
ALTER TABLE "itens" ADD COLUMN "busca" "tsvector" GENERATED ALWAYS AS (setweight(to_tsvector('portugues_sem_acento'::regconfig, titulo), 'A') || setweight(to_tsvector('portugues_sem_acento'::regconfig, descricao), 'B')) STORED NOT NULL;--> statement-breakpoint
CREATE INDEX "chamados_busca" ON "chamados" USING gin ("busca");--> statement-breakpoint
CREATE INDEX "itens_busca" ON "itens" USING gin ("busca");