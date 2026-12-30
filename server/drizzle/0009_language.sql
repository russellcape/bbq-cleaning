CREATE TYPE "public"."language" AS ENUM('en', 'fr');--> statement-breakpoint
ALTER TABLE "requests" ADD COLUMN "language" "language" DEFAULT 'en' NOT NULL;