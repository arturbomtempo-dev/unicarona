CREATE TABLE "ride_locations" (
	"id" uuid PRIMARY KEY NOT NULL,
	"ride_id" uuid NOT NULL,
	"location" extensions.geography(Point,4326) NOT NULL,
	"accuracy_meters" real,
	"recorded_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "ride_locations" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "rides" ADD COLUMN "tracking_token" uuid DEFAULT gen_random_uuid() NOT NULL;--> statement-breakpoint
ALTER TABLE "ride_locations" ADD CONSTRAINT "ride_locations_ride_id_rides_id_fk" FOREIGN KEY ("ride_id") REFERENCES "public"."rides"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ride_locations_ride_id_recorded_at_index" ON "ride_locations" USING btree ("ride_id","recorded_at");