/**
 * Database schema — docs/brief.md → Data model (13 tables).
 *
 * - Every table has id (uuid), created_at and updated_at (kept current by a trigger).
 * - Money is integer fils with a currency column that is always 'AED' in v1.
 * - Row-level security is enabled on every table in drizzle/0001_security.sql.
 * - Business-rule numbers (limits, fees) are NOT encoded here; they live in lib/config/rules.ts.
 */
import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { authUsers } from "drizzle-orm/supabase";

// ---------------------------------------------------------------------------
// Enums
// ---------------------------------------------------------------------------

export const localeEnum = pgEnum("locale", ["en", "ar"]);
export const companyPlanEnum = pgEnum("company_plan", ["free", "starter", "growth"]);
export const companyRoleEnum = pgEnum("company_role", ["admin", "organiser"]);
export const occasionEnum = pgEnum("occasion", [
  "farewell",
  "birthday",
  "work_anniversary",
  "new_baby",
  "wedding",
  "promotion",
  "eid",
  "national_day",
  "condolence",
  "other",
]);
/** Allowed moves are listed in docs/brief.md → Board statuses and allowed moves. */
export const boardStatusEnum = pgEnum("board_status", [
  "draft",
  "collecting",
  "closed",
  "gift_chosen",
  "revealed",
  "archived",
  "cancelled",
]);
export const organiserRoleEnum = pgEnum("organiser_role", ["owner", "co"]);
export const moderationStatusEnum = pgEnum("moderation_status", [
  "pending",
  "approved",
  "held",
  "blocked",
]);
export const contributionStatusEnum = pgEnum("contribution_status", [
  "pending",
  "succeeded",
  "failed",
  "refunded",
]);
export const giftOrderStatusEnum = pgEnum("gift_order_status", [
  "pending",
  "issued",
  "delivered",
  "failed",
]);
export const reminderChannelEnum = pgEnum("reminder_channel", ["email"]);

// ---------------------------------------------------------------------------
// Shared columns
// ---------------------------------------------------------------------------

const id = () => uuid("id").primaryKey().defaultRandom();
const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
};
const currency = () => text("currency").notNull().default("AED");

// ---------------------------------------------------------------------------
// Tables
// ---------------------------------------------------------------------------

/** Optional: personal boards have no company. */
export const companies = pgTable(
  "companies",
  {
    id: id(),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    logoUrl: text("logo_url"),
    brandColor: text("brand_color"),
    defaultLocale: localeEnum("default_locale").notNull().default("en"),
    plan: companyPlanEnum("plan").notNull().default("free"),
    ...timestamps,
  },
  (t) => [uniqueIndex("companies_slug_key").on(t.slug)],
);

/** One row per Supabase auth user, created by a trigger on auth.users. */
export const users = pgTable("users", {
  id: uuid("id")
    .primaryKey()
    .references(() => authUsers.id, { onDelete: "cascade" }),
  email: text("email").notNull(),
  name: text("name"),
  locale: localeEnum("locale").notNull().default("en"),
  avatarUrl: text("avatar_url"),
  ...timestamps,
});

export const companyMembers = pgTable(
  "company_members",
  {
    id: id(),
    companyId: uuid("company_id")
      .notNull()
      .references(() => companies.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: companyRoleEnum("role").notNull(),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("company_members_company_user_key").on(t.companyId, t.userId),
    index("company_members_user_idx").on(t.userId),
  ],
);

/** From the HR file upload. Birthday is month and day only: no birth year is stored. */
export const people = pgTable(
  "people",
  {
    id: id(),
    companyId: uuid("company_id")
      .notNull()
      .references(() => companies.id, { onDelete: "cascade" }),
    fullName: text("full_name").notNull(),
    email: text("email"),
    team: text("team"),
    birthdayMonth: smallint("birthday_month"),
    birthdayDay: smallint("birthday_day"),
    startDate: date("start_date"),
    leavingDate: date("leaving_date"),
    preferredLocale: localeEnum("preferred_locale"),
    ...timestamps,
  },
  (t) => [
    index("people_company_idx").on(t.companyId),
    check("people_birthday_month_check", sql`${t.birthdayMonth} between 1 and 12`),
    check("people_birthday_day_check", sql`${t.birthdayDay} between 1 and 31`),
    check(
      "people_birthday_both_or_neither",
      sql`(${t.birthdayMonth} is null) = (${t.birthdayDay} is null)`,
    ),
  ],
);

export const boards = pgTable(
  "boards",
  {
    id: id(),
    slug: text("slug").notNull(),
    companyId: uuid("company_id").references(() => companies.id, { onDelete: "set null" }),
    organiserId: uuid("organiser_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    occasion: occasionEnum("occasion").notNull(),
    recipientName: text("recipient_name").notNull(),
    recipientEmail: text("recipient_email"),
    title: text("title").notNull(),
    designId: text("design_id").notNull().default("default"),
    locale: localeEnum("locale").notNull().default("en"),
    status: boardStatusEnum("status").notNull().default("draft"),
    deadlineAt: timestamp("deadline_at", { withTimezone: true }),
    revealAt: timestamp("reveal_at", { withTimezone: true }),
    surpriseMode: boolean("surprise_mode").notNull().default(false),
    giftPotEnabled: boolean("gift_pot_enabled").notNull().default(false),
    suggestedAmountFils: integer("suggested_amount_fils"),
    targetAmountFils: integer("target_amount_fils"),
    currency: currency(),
    culturalFilters: jsonb("cultural_filters").notNull().default({}),
    /** When the link was first published (draft → collecting). */
    publishedAt: timestamp("published_at", { withTimezone: true }),
    /** Secret for the recipient's /r/[token] link, created at publish time. See docs/decisions.md. */
    recipientToken: text("recipient_token"),
    /** Countries the board link was opened from (ISO codes), for the payout check (brief → US-12). */
    openedCountries: jsonb("opened_countries").$type<string[]>().notNull().default([]),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("boards_slug_key").on(t.slug),
    uniqueIndex("boards_recipient_token_key").on(t.recipientToken),
    index("boards_organiser_idx").on(t.organiserId),
    index("boards_company_idx").on(t.companyId),
    index("boards_status_idx").on(t.status),
    check("boards_currency_check", sql`${t.currency} = 'AED'`),
    check("boards_amounts_check", sql`coalesce(${t.suggestedAmountFils}, 0) >= 0 and coalesce(${t.targetAmountFils}, 0) >= 0`),
    check("boards_reveal_after_deadline", sql`${t.revealAt} is null or ${t.deadlineAt} is null or ${t.revealAt} >= ${t.deadlineAt}`),
    // Condolence boards are messages only (brief → Business rules).
    check("boards_condolence_no_gift", sql`not (${t.occasion} = 'condolence' and ${t.giftPotEnabled})`),
  ],
);

export const boardOrganisers = pgTable(
  "board_organisers",
  {
    id: id(),
    boardId: uuid("board_id")
      .notNull()
      .references(() => boards.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: organiserRoleEnum("role").notNull(),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("board_organisers_board_user_key").on(t.boardId, t.userId),
    index("board_organisers_user_idx").on(t.userId),
  ],
);

export type MediaItem = {
  kind: "photo" | "video" | "voice" | "gif";
  /** Storage path, or "giphy:<id>" for GIFs (shown from GIPHY, not stored by us). */
  path: string;
  mimeType: string;
  bytes: number;
  durationSeconds?: number;
  width?: number;
  height?: number;
  alt?: string;
};

export const posts = pgTable(
  "posts",
  {
    id: id(),
    boardId: uuid("board_id")
      .notNull()
      .references(() => boards.id, { onDelete: "cascade" }),
    authorName: text("author_name").notNull(),
    authorEmail: text("author_email"),
    /** Secret that lets the author edit later. Stored hashed (see docs/decisions.md). */
    authorToken: text("author_token").notNull(),
    body: text("body").notNull().default(""),
    language: text("language"),
    media: jsonb("media").$type<MediaItem[]>().notNull().default([]),
    aiAssisted: boolean("ai_assisted").notNull().default(false),
    moderationStatus: moderationStatusEnum("moderation_status").notNull().default("pending"),
    moderationReason: text("moderation_reason"),
    ...timestamps,
  },
  (t) => [
    index("posts_board_idx").on(t.boardId),
    index("posts_moderation_idx").on(t.moderationStatus),
  ],
);

/** Never store card data. Kept when a board is deleted (payment records are retained by law). */
export const contributions = pgTable(
  "contributions",
  {
    id: id(),
    boardId: uuid("board_id")
      .notNull()
      .references(() => boards.id, { onDelete: "restrict" }),
    contributorName: text("contributor_name").notNull(),
    contributorEmail: text("contributor_email").notNull(),
    amountFils: integer("amount_fils").notNull(),
    feeFils: integer("fee_fils").notNull().default(0),
    currency: currency(),
    provider: text("provider").notNull(),
    providerRef: text("provider_ref"),
    /** "card" (3.5% fee) or "bank"/"aani" (flat AED 2 fee). */
    method: text("method").notNull().default("card"),
    locale: localeEnum("locale").notNull().default("en"),
    status: contributionStatusEnum("status").notNull().default("pending"),
    showAmountToOrganiser: boolean("show_amount_to_organiser").notNull().default(false),
    ...timestamps,
  },
  (t) => [
    index("contributions_board_idx").on(t.boardId),
    uniqueIndex("contributions_provider_ref_key").on(t.provider, t.providerRef),
    check("contributions_currency_check", sql`${t.currency} = 'AED'`),
    check("contributions_amount_check", sql`${t.amountFils} > 0 and ${t.feeFils} >= 0`),
  ],
);

/** Up to 3 AI suggestions per board. */
export const giftOptions = pgTable(
  "gift_options",
  {
    id: id(),
    boardId: uuid("board_id")
      .notNull()
      .references(() => boards.id, { onDelete: "cascade" }),
    provider: text("provider").notNull(),
    sku: text("sku").notNull(),
    title: text("title").notNull(),
    priceFils: integer("price_fils").notNull(),
    currency: currency(),
    imageUrl: text("image_url"),
    reason: text("reason"),
    rank: smallint("rank").notNull(),
    ...timestamps,
  },
  (t) => [
    index("gift_options_board_idx").on(t.boardId),
    check("gift_options_currency_check", sql`${t.currency} = 'AED'`),
    check("gift_options_price_check", sql`${t.priceFils} >= 0`),
  ],
);

export const giftOrders = pgTable(
  "gift_orders",
  {
    id: id(),
    boardId: uuid("board_id")
      .notNull()
      .references(() => boards.id, { onDelete: "restrict" }),
    giftOptionId: uuid("gift_option_id").references(() => giftOptions.id, { onDelete: "set null" }),
    /** Value put on the gift card (the gift's price plus any leftover, by default). */
    amountFils: integer("amount_fils").notNull().default(0),
    currency: currency(),
    payoutHoldReasons: jsonb("payout_hold_reasons").$type<string[]>().notNull().default([]),
    providerRef: text("provider_ref"),
    status: giftOrderStatusEnum("status").notNull().default("pending"),
    delivery: jsonb("delivery").notNull().default({}),
    payoutHold: boolean("payout_hold").notNull().default(false),
    ...timestamps,
  },
  (t) => [
    index("gift_orders_board_idx").on(t.boardId),
    check("gift_orders_currency_check", sql`${t.currency} = 'AED'`),
    check("gift_orders_amount_check", sql`${t.amountFils} >= 0`),
  ],
);

/** Target is either an email address or a person from the people calendar. */
export const reminders = pgTable(
  "reminders",
  {
    id: id(),
    boardId: uuid("board_id")
      .notNull()
      .references(() => boards.id, { onDelete: "cascade" }),
    targetEmail: text("target_email"),
    targetPersonId: uuid("target_person_id").references(() => people.id, { onDelete: "cascade" }),
    channel: reminderChannelEnum("channel").notNull().default("email"),
    kind: text("kind").notNull(),
    scheduledAt: timestamp("scheduled_at", { withTimezone: true }).notNull(),
    sentAt: timestamp("sent_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    index("reminders_board_idx").on(t.boardId),
    index("reminders_due_idx").on(t.scheduledAt),
    check("reminders_target_check", sql`num_nonnulls(${t.targetEmail}, ${t.targetPersonId}) = 1`),
  ],
);

/** Append-only: a trigger blocks update and delete (drizzle/0001_security.sql). */
export const auditLog = pgTable(
  "audit_log",
  {
    id: id(),
    actorId: uuid("actor_id").references(() => users.id, { onDelete: "set null" }),
    /** For contributors and recipients, who act through a link token. Store a hash, not the token. */
    actorToken: text("actor_token"),
    action: text("action").notNull(),
    entity: text("entity").notNull(),
    entityId: uuid("entity_id"),
    before: jsonb("before"),
    after: jsonb("after"),
    reason: text("reason"),
    ...timestamps,
  },
  (t) => [
    index("audit_log_entity_idx").on(t.entity, t.entityId),
    index("audit_log_actor_idx").on(t.actorId),
    // Once-only side effects (e.g. the reveal email) are claimed by inserting one of these.
    uniqueIndex("audit_log_once_key")
      .on(t.action, t.entityId)
      .where(sql`${t.action} in ('email.reveal_sent', 'email.receipt_sent', 'email.refund_sent')`),
  ],
);

/** Message text (request_text, response_text) is removed after 30 days; text_purged_at records when. */
export const aiCalls = pgTable(
  "ai_calls",
  {
    id: id(),
    function: text("function").notNull(),
    model: text("model").notNull(),
    inputTokens: integer("input_tokens"),
    outputTokens: integer("output_tokens"),
    latencyMs: integer("latency_ms"),
    status: text("status").notNull(),
    boardId: uuid("board_id").references(() => boards.id, { onDelete: "set null" }),
    requestText: text("request_text"),
    responseText: text("response_text"),
    textPurgedAt: timestamp("text_purged_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    index("ai_calls_board_idx").on(t.boardId),
    index("ai_calls_created_idx").on(t.createdAt),
  ],
);

/**
 * Payment and gift provider webhooks: the raw event is saved, and the unique
 * (provider, event_id) makes each event processed once only (brief → Webhooks).
 */
export const webhookEvents = pgTable(
  "webhook_events",
  {
    id: id(),
    provider: text("provider").notNull(),
    eventId: text("event_id").notNull(),
    type: text("type").notNull(),
    payload: jsonb("payload").notNull(),
    processedAt: timestamp("processed_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [uniqueIndex("webhook_events_provider_event_key").on(t.provider, t.eventId)],
);
