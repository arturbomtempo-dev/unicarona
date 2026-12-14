CREATE EXTENSION IF NOT EXISTS postgis WITH SCHEMA extensions;--> statement-breakpoint
CREATE TYPE "public"."ride_status" AS ENUM('published', 'in_progress', 'completed', 'cancelled', 'cancelled_no_show');--> statement-breakpoint
CREATE TABLE "rides" (
	"id" uuid PRIMARY KEY NOT NULL,
	"driver_id" uuid NOT NULL,
	"origin_label" varchar(255) NOT NULL,
	"origin_location" extensions.geography(Point,4326) NOT NULL,
	"destination_label" varchar(255) NOT NULL,
	"destination_location" extensions.geography(Point,4326) NOT NULL,
	"departure_at" timestamp with time zone NOT NULL,
	"seats" smallint NOT NULL,
	"vehicle_model" varchar(60) NOT NULL,
	"vehicle_plate" varchar(7) NOT NULL,
	"fare_cents" integer NOT NULL,
	"fee_cents" integer NOT NULL,
	"status" "ride_status" DEFAULT 'published' NOT NULL,
	"cancelled_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "rides_seats_check" CHECK ("rides"."seats" BETWEEN 1 AND 4),
	CONSTRAINT "rides_vehicle_plate_check" CHECK ("rides"."vehicle_plate" ~ '^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$'),
	CONSTRAINT "rides_price_check" CHECK ("rides"."fare_cents" > 0 AND "rides"."fee_cents" >= 0)
);
--> statement-breakpoint
ALTER TABLE "rides" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "rides" ADD CONSTRAINT "rides_driver_id_users_id_fk" FOREIGN KEY ("driver_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "rides_driver_id_departure_at_index" ON "rides" USING btree ("driver_id","departure_at");--> statement-breakpoint
CREATE INDEX "rides_origin_location_index" ON "rides" USING gist ("origin_location");--> statement-breakpoint
CREATE INDEX "rides_destination_location_index" ON "rides" USING gist ("destination_location");