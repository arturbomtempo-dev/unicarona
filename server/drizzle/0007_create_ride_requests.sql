CREATE TYPE "public"."ride_request_status" AS ENUM('pending', 'approved', 'rejected', 'cancelled');--> statement-breakpoint
CREATE TABLE "ride_requests" (
	"id" uuid PRIMARY KEY NOT NULL,
	"ride_id" uuid NOT NULL,
	"passenger_id" uuid NOT NULL,
	"status" "ride_request_status" DEFAULT 'pending' NOT NULL,
	"responded_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "ride_requests" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "ride_requests" ADD CONSTRAINT "ride_requests_ride_id_rides_id_fk" FOREIGN KEY ("ride_id") REFERENCES "public"."rides"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ride_requests" ADD CONSTRAINT "ride_requests_passenger_id_users_id_fk" FOREIGN KEY ("passenger_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ride_requests_ride_id_status_index" ON "ride_requests" USING btree ("ride_id","status");--> statement-breakpoint
CREATE INDEX "ride_requests_passenger_id_created_at_index" ON "ride_requests" USING btree ("passenger_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "ride_requests_ride_passenger_active_unique" ON "ride_requests" USING btree ("ride_id","passenger_id") WHERE "ride_requests"."status" IN ('pending', 'approved');