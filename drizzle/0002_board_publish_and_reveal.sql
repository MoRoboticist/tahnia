ALTER TABLE "boards" ADD COLUMN "published_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "boards" ADD COLUMN "recipient_token" text;--> statement-breakpoint
CREATE UNIQUE INDEX "boards_recipient_token_key" ON "boards" USING btree ("recipient_token");