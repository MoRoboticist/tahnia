CREATE TABLE "webhook_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"provider" text NOT NULL,
	"event_id" text NOT NULL,
	"type" text NOT NULL,
	"payload" jsonb NOT NULL,
	"processed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
DROP INDEX "audit_log_once_key";--> statement-breakpoint
ALTER TABLE "boards" ADD COLUMN "opened_countries" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "contributions" ADD COLUMN "method" text DEFAULT 'card' NOT NULL;--> statement-breakpoint
ALTER TABLE "contributions" ADD COLUMN "locale" "locale" DEFAULT 'en' NOT NULL;--> statement-breakpoint
ALTER TABLE "gift_orders" ADD COLUMN "amount_fils" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "gift_orders" ADD COLUMN "currency" text DEFAULT 'AED' NOT NULL;--> statement-breakpoint
ALTER TABLE "gift_orders" ADD COLUMN "payout_hold_reasons" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "webhook_events_provider_event_key" ON "webhook_events" USING btree ("provider","event_id");--> statement-breakpoint
CREATE UNIQUE INDEX "audit_log_once_key" ON "audit_log" USING btree ("action","entity_id") WHERE "audit_log"."action" in ('email.reveal_sent', 'email.receipt_sent', 'email.refund_sent');--> statement-breakpoint
ALTER TABLE "gift_orders" ADD CONSTRAINT "gift_orders_currency_check" CHECK ("gift_orders"."currency" = 'AED');--> statement-breakpoint
ALTER TABLE "gift_orders" ADD CONSTRAINT "gift_orders_amount_check" CHECK ("gift_orders"."amount_fils" >= 0);--> statement-breakpoint
-- webhook_events: written only by the server; platform reviewers can read it. No access for anyone else.
CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.webhook_events FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
--> statement-breakpoint
ALTER TABLE public.webhook_events ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON public.webhook_events FROM anon;
--> statement-breakpoint
CREATE POLICY webhook_events_select_reviewer ON public.webhook_events FOR SELECT TO authenticated
  USING (public.is_platform_reviewer());
