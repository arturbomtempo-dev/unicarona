CREATE TYPE "public"."payment_status" AS ENUM('pending', 'paid', 'expired', 'cancelled', 'refund_pending', 'refunded');--> statement-breakpoint
ALTER TYPE "public"."ride_request_status" ADD VALUE 'expired';--> statement-breakpoint
ALTER TYPE "public"."ride_request_notification_type" ADD VALUE 'seat_released';--> statement-breakpoint
ALTER TYPE "public"."ride_request_notification_type" ADD VALUE 'payment_confirmed';--> statement-breakpoint
CREATE TABLE "payments" (
	"id" uuid PRIMARY KEY NOT NULL,
	"request_id" uuid NOT NULL,
	"passenger_id" uuid NOT NULL,
	"driver_id" uuid NOT NULL,
	"asaas_customer_id" varchar(64) NOT NULL,
	"asaas_payment_id" varchar(64) NOT NULL,
	"amount_cents" integer NOT NULL,
	"driver_share_cents" integer NOT NULL,
	"pix_copy_paste" text NOT NULL,
	"pix_qr_code_image" text NOT NULL,
	"status" "payment_status" DEFAULT 'pending' NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"paid_at" timestamp with time zone,
	"refund_requested_at" timestamp with time zone,
	"refund_attempts" integer DEFAULT 0 NOT NULL,
	"refund_next_attempt_at" timestamp with time zone,
	"refunded_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "payments_requestId_unique" UNIQUE("request_id"),
	CONSTRAINT "payments_asaasPaymentId_unique" UNIQUE("asaas_payment_id")
);
--> statement-breakpoint
ALTER TABLE "payments" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_request_id_ride_requests_id_fk" FOREIGN KEY ("request_id") REFERENCES "public"."ride_requests"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_passenger_id_users_id_fk" FOREIGN KEY ("passenger_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_driver_id_users_id_fk" FOREIGN KEY ("driver_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "payments_pending_expiry_index" ON "payments" USING btree ("status","expires_at");--> statement-breakpoint
CREATE INDEX "payments_refund_queue_index" ON "payments" USING btree ("status","refund_next_attempt_at");--> statement-breakpoint
CREATE INDEX "payments_passenger_id_index" ON "payments" USING btree ("passenger_id");