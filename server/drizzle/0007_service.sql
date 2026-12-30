CREATE TYPE "public"."service" AS ENUM('bbq', 'egg', 'gasket', 'outdoor_kitchen');--> statement-breakpoint
ALTER TABLE "requests" ADD COLUMN "service" "service" DEFAULT 'bbq' NOT NULL;