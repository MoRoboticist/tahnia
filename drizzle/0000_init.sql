CREATE TYPE "public"."board_status" AS ENUM('draft', 'collecting', 'closed', 'gift_chosen', 'revealed', 'archived', 'cancelled');--> statement-breakpoint
CREATE TYPE "public"."company_plan" AS ENUM('free', 'starter', 'growth');--> statement-breakpoint
CREATE TYPE "public"."company_role" AS ENUM('admin', 'organiser');--> statement-breakpoint
CREATE TYPE "public"."contribution_status" AS ENUM('pending', 'succeeded', 'failed', 'refunded');--> statement-breakpoint
CREATE TYPE "public"."gift_order_status" AS ENUM('pending', 'issued', 'delivered', 'failed');--> statement-breakpoint
CREATE TYPE "public"."locale" AS ENUM('en', 'ar');--> statement-breakpoint
CREATE TYPE "public"."moderation_status" AS ENUM('pending', 'approved', 'held', 'blocked');--> statement-breakpoint
CREATE TYPE "public"."occasion" AS ENUM('farewell', 'birthday', 'work_anniversary', 'new_baby', 'wedding', 'promotion', 'eid', 'national_day', 'condolence', 'other');--> statement-breakpoint
CREATE TYPE "public"."organiser_role" AS ENUM('owner', 'co');--> statement-breakpoint
CREATE TYPE "public"."reminder_channel" AS ENUM('email');--> statement-breakpoint
CREATE TABLE "ai_calls" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"function" text NOT NULL,
	"model" text NOT NULL,
	"input_tokens" integer,
	"output_tokens" integer,
	"latency_ms" integer,
	"status" text NOT NULL,
	"board_id" uuid,
	"request_text" text,
	"response_text" text,
	"text_purged_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "audit_log" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"actor_id" uuid,
	"actor_token" text,
	"action" text NOT NULL,
	"entity" text NOT NULL,
	"entity_id" uuid,
	"before" jsonb,
	"after" jsonb,
	"reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "board_organisers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"board_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"role" "organiser_role" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "boards" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"company_id" uuid,
	"organiser_id" uuid NOT NULL,
	"occasion" "occasion" NOT NULL,
	"recipient_name" text NOT NULL,
	"recipient_email" text,
	"title" text NOT NULL,
	"design_id" text DEFAULT 'default' NOT NULL,
	"locale" "locale" DEFAULT 'en' NOT NULL,
	"status" "board_status" DEFAULT 'draft' NOT NULL,
	"deadline_at" timestamp with time zone,
	"reveal_at" timestamp with time zone,
	"surprise_mode" boolean DEFAULT false NOT NULL,
	"gift_pot_enabled" boolean DEFAULT false NOT NULL,
	"suggested_amount_fils" integer,
	"target_amount_fils" integer,
	"currency" text DEFAULT 'AED' NOT NULL,
	"cultural_filters" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "boards_currency_check" CHECK ("boards"."currency" = 'AED'),
	CONSTRAINT "boards_amounts_check" CHECK (coalesce("boards"."suggested_amount_fils", 0) >= 0 and coalesce("boards"."target_amount_fils", 0) >= 0),
	CONSTRAINT "boards_reveal_after_deadline" CHECK ("boards"."reveal_at" is null or "boards"."deadline_at" is null or "boards"."reveal_at" >= "boards"."deadline_at"),
	CONSTRAINT "boards_condolence_no_gift" CHECK (not ("boards"."occasion" = 'condolence' and "boards"."gift_pot_enabled"))
);
--> statement-breakpoint
CREATE TABLE "companies" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"logo_url" text,
	"brand_color" text,
	"default_locale" "locale" DEFAULT 'en' NOT NULL,
	"plan" "company_plan" DEFAULT 'free' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "company_members" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"company_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"role" "company_role" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "contributions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"board_id" uuid NOT NULL,
	"contributor_name" text NOT NULL,
	"contributor_email" text NOT NULL,
	"amount_fils" integer NOT NULL,
	"fee_fils" integer DEFAULT 0 NOT NULL,
	"currency" text DEFAULT 'AED' NOT NULL,
	"provider" text NOT NULL,
	"provider_ref" text,
	"status" "contribution_status" DEFAULT 'pending' NOT NULL,
	"show_amount_to_organiser" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "contributions_currency_check" CHECK ("contributions"."currency" = 'AED'),
	CONSTRAINT "contributions_amount_check" CHECK ("contributions"."amount_fils" > 0 and "contributions"."fee_fils" >= 0)
);
--> statement-breakpoint
CREATE TABLE "gift_options" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"board_id" uuid NOT NULL,
	"provider" text NOT NULL,
	"sku" text NOT NULL,
	"title" text NOT NULL,
	"price_fils" integer NOT NULL,
	"currency" text DEFAULT 'AED' NOT NULL,
	"image_url" text,
	"reason" text,
	"rank" smallint NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "gift_options_currency_check" CHECK ("gift_options"."currency" = 'AED'),
	CONSTRAINT "gift_options_price_check" CHECK ("gift_options"."price_fils" >= 0)
);
--> statement-breakpoint
CREATE TABLE "gift_orders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"board_id" uuid NOT NULL,
	"gift_option_id" uuid,
	"provider_ref" text,
	"status" "gift_order_status" DEFAULT 'pending' NOT NULL,
	"delivery" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"payout_hold" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "people" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"company_id" uuid NOT NULL,
	"full_name" text NOT NULL,
	"email" text,
	"team" text,
	"birthday_month" smallint,
	"birthday_day" smallint,
	"start_date" date,
	"leaving_date" date,
	"preferred_locale" "locale",
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "people_birthday_month_check" CHECK ("people"."birthday_month" between 1 and 12),
	CONSTRAINT "people_birthday_day_check" CHECK ("people"."birthday_day" between 1 and 31),
	CONSTRAINT "people_birthday_both_or_neither" CHECK (("people"."birthday_month" is null) = ("people"."birthday_day" is null))
);
--> statement-breakpoint
CREATE TABLE "posts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"board_id" uuid NOT NULL,
	"author_name" text NOT NULL,
	"author_email" text,
	"author_token" text NOT NULL,
	"body" text DEFAULT '' NOT NULL,
	"language" text,
	"media" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"ai_assisted" boolean DEFAULT false NOT NULL,
	"moderation_status" "moderation_status" DEFAULT 'pending' NOT NULL,
	"moderation_reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "reminders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"board_id" uuid NOT NULL,
	"target_email" text,
	"target_person_id" uuid,
	"channel" "reminder_channel" DEFAULT 'email' NOT NULL,
	"kind" text NOT NULL,
	"scheduled_at" timestamp with time zone NOT NULL,
	"sent_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "reminders_target_check" CHECK (num_nonnulls("reminders"."target_email", "reminders"."target_person_id") = 1)
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"name" text,
	"locale" "locale" DEFAULT 'en' NOT NULL,
	"avatar_url" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "ai_calls" ADD CONSTRAINT "ai_calls_board_id_boards_id_fk" FOREIGN KEY ("board_id") REFERENCES "public"."boards"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_log" ADD CONSTRAINT "audit_log_actor_id_users_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "board_organisers" ADD CONSTRAINT "board_organisers_board_id_boards_id_fk" FOREIGN KEY ("board_id") REFERENCES "public"."boards"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "board_organisers" ADD CONSTRAINT "board_organisers_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "boards" ADD CONSTRAINT "boards_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "boards" ADD CONSTRAINT "boards_organiser_id_users_id_fk" FOREIGN KEY ("organiser_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "company_members" ADD CONSTRAINT "company_members_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "company_members" ADD CONSTRAINT "company_members_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contributions" ADD CONSTRAINT "contributions_board_id_boards_id_fk" FOREIGN KEY ("board_id") REFERENCES "public"."boards"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gift_options" ADD CONSTRAINT "gift_options_board_id_boards_id_fk" FOREIGN KEY ("board_id") REFERENCES "public"."boards"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gift_orders" ADD CONSTRAINT "gift_orders_board_id_boards_id_fk" FOREIGN KEY ("board_id") REFERENCES "public"."boards"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gift_orders" ADD CONSTRAINT "gift_orders_gift_option_id_gift_options_id_fk" FOREIGN KEY ("gift_option_id") REFERENCES "public"."gift_options"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "people" ADD CONSTRAINT "people_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "posts" ADD CONSTRAINT "posts_board_id_boards_id_fk" FOREIGN KEY ("board_id") REFERENCES "public"."boards"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reminders" ADD CONSTRAINT "reminders_board_id_boards_id_fk" FOREIGN KEY ("board_id") REFERENCES "public"."boards"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reminders" ADD CONSTRAINT "reminders_target_person_id_people_id_fk" FOREIGN KEY ("target_person_id") REFERENCES "public"."people"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_id_users_id_fk" FOREIGN KEY ("id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ai_calls_board_idx" ON "ai_calls" USING btree ("board_id");--> statement-breakpoint
CREATE INDEX "ai_calls_created_idx" ON "ai_calls" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "audit_log_entity_idx" ON "audit_log" USING btree ("entity","entity_id");--> statement-breakpoint
CREATE INDEX "audit_log_actor_idx" ON "audit_log" USING btree ("actor_id");--> statement-breakpoint
CREATE UNIQUE INDEX "board_organisers_board_user_key" ON "board_organisers" USING btree ("board_id","user_id");--> statement-breakpoint
CREATE INDEX "board_organisers_user_idx" ON "board_organisers" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "boards_slug_key" ON "boards" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "boards_organiser_idx" ON "boards" USING btree ("organiser_id");--> statement-breakpoint
CREATE INDEX "boards_company_idx" ON "boards" USING btree ("company_id");--> statement-breakpoint
CREATE INDEX "boards_status_idx" ON "boards" USING btree ("status");--> statement-breakpoint
CREATE UNIQUE INDEX "companies_slug_key" ON "companies" USING btree ("slug");--> statement-breakpoint
CREATE UNIQUE INDEX "company_members_company_user_key" ON "company_members" USING btree ("company_id","user_id");--> statement-breakpoint
CREATE INDEX "company_members_user_idx" ON "company_members" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "contributions_board_idx" ON "contributions" USING btree ("board_id");--> statement-breakpoint
CREATE UNIQUE INDEX "contributions_provider_ref_key" ON "contributions" USING btree ("provider","provider_ref");--> statement-breakpoint
CREATE INDEX "gift_options_board_idx" ON "gift_options" USING btree ("board_id");--> statement-breakpoint
CREATE INDEX "gift_orders_board_idx" ON "gift_orders" USING btree ("board_id");--> statement-breakpoint
CREATE INDEX "people_company_idx" ON "people" USING btree ("company_id");--> statement-breakpoint
CREATE INDEX "posts_board_idx" ON "posts" USING btree ("board_id");--> statement-breakpoint
CREATE INDEX "posts_moderation_idx" ON "posts" USING btree ("moderation_status");--> statement-breakpoint
CREATE INDEX "reminders_board_idx" ON "reminders" USING btree ("board_id");--> statement-breakpoint
CREATE INDEX "reminders_due_idx" ON "reminders" USING btree ("scheduled_at");