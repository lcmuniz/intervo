CREATE TYPE "public"."plano" AS ENUM('ate-5', 'ate-20', 'ate-50');--> statement-breakpoint
ALTER TABLE "organizacoes" ADD COLUMN "plano" "plano";