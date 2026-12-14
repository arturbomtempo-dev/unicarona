ALTER TYPE "public"."ride_request_notification_type" ADD VALUE 'ride_started';--> statement-breakpoint
ALTER TYPE "public"."ride_request_notification_type" ADD VALUE 'ride_completed';--> statement-breakpoint
ALTER TABLE "rides" ADD COLUMN "started_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "rides" ADD COLUMN "completed_at" timestamp with time zone;