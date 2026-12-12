ALTER TABLE "usuarios" ADD COLUMN "username" text;--> statement-breakpoint
WITH base AS (
  SELECT
    id,
    lower(split_part(email, '@', 1)) AS prefixo,
    ROW_NUMBER() OVER (PARTITION BY lower(split_part(email, '@', 1)) ORDER BY criado_em ASC, id ASC) AS seq
  FROM "usuarios"
)
UPDATE "usuarios" u
SET "username" = CASE WHEN base.seq = 1 THEN base.prefixo ELSE base.prefixo || base.seq::text END
FROM base
WHERE u.id = base.id;--> statement-breakpoint
ALTER TABLE "usuarios" ALTER COLUMN "username" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "usuarios" ADD CONSTRAINT "usuarios_username_unique" UNIQUE("username");
