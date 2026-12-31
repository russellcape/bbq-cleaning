CREATE TYPE "public"."device" AS ENUM('mobile', 'computer');--> statement-breakpoint
CREATE TYPE "public"."visit_step" AS ENUM('visited', 'form_seen', 'form_started', 'sent');--> statement-breakpoint
CREATE TABLE "visits" (
	"id" uuid PRIMARY KEY NOT NULL,
	"language" "language" NOT NULL,
	"device" "device" NOT NULL,
	"source" text,
	"step" "visit_step" DEFAULT 'visited' NOT NULL,
	"last_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "visits_created_at_idx" ON "visits" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "visits_last_seen_at_idx" ON "visits" USING btree ("last_seen_at");