ALTER TABLE "users" ADD COLUMN "offers_rides" boolean DEFAULT false NOT NULL;--> statement-breakpoint
UPDATE "users" SET "phone" = substring("phone" from 4) WHERE "phone" ~ '^\+55[0-9]{11}$';
