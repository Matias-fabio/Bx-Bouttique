CREATE TABLE "shipping_zones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" varchar(30) NOT NULL,
	"name" varchar(80) NOT NULL,
	"postal_code_from" integer NOT NULL,
	"postal_code_to" integer NOT NULL,
	"price_in_cents" integer NOT NULL,
	"delivery_estimate" varchar(80) NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "shipping_zones_code_unique" UNIQUE("code"),
	CONSTRAINT "shipping_zones_valid_range" CHECK ("shipping_zones"."postal_code_from" BETWEEN 1000 AND 9999 AND "shipping_zones"."postal_code_to" BETWEEN "shipping_zones"."postal_code_from" AND 9999),
	CONSTRAINT "shipping_zones_price_non_negative" CHECK ("shipping_zones"."price_in_cents" >= 0)
);
--> statement-breakpoint
ALTER TABLE "shipping_zones" ENABLE ROW LEVEL SECURITY;