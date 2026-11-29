# Tahnia — v1 Build Brief for Claude Code

Version: 29 Nov 2026 (founder changes: email + password sign-in; GIFs in messages; gift pot (M3) built before AI (M2))

## How to use this brief

**This is the spec Claude Code builds from. The Product Foundation doc explains *why*; this one says exactly *what* to build. Where they differ, this one wins.**

1. This file lives in the repo as `docs/brief.md`.
2. `CLAUDE.md` in the repo root holds the working rules. Claude Code reads it at the start of every session.
3. Build **one milestone at a time** (section "Build milestones"), and check each against its definition of done before moving on.
4. When something changes, update this file first, then tell Claude Code to re-read `docs/brief.md`.

**Writing conventions in this brief:** "must" means required for v1; "should" means build it if it's cheap; anything marked *(assumption)* is a sensible default that can change. Money is always in fils (AED × 100, as an integer) in code and the database, and shown as AED in the interface.

## What v1 is, and what it isn't

**v1 is a mobile-first web app in English and Arabic where an organiser creates a celebration board, shares one link, colleagues add messages and chip in to a gift, AI helps along the way, and the recipient opens the board and gift on the day.** It targets UAE workplaces first.

| In v1 (must) | Not in v1 |
| --- | --- |
| Boards: text, photos, short videos, voice notes, GIFs (GIPHY, workplace-safe rating); 20 occasion designs; surprise mode; scheduled reveal; slideshow | Native iOS and Android apps |
| Gift pot with real money through a payment-provider *interface*, with a mock provider plus one real provider (decided in M5) | Holding money ourselves, wallets, savings circles, bill splitting |
| Gift cards from one provider through a gift-provider *interface*, mocked until a partner signs | Physical gifts, experiences, printed books, video montages |
| AI: board setup from one sentence, writing help, translation, reminders, gift suggestions, thank-you help, safety checks | Teams and Slack apps, HR system integrations (CSV upload only) |
| Company workspace: branding, people calendar (CSV), organiser roles, upcoming occasions | HR insights and reporting, company gift budgets |
| Platform admin: moderation review queue, payout holds | Saudi Arabia, SAR, other currencies |
| Email notifications; share by WhatsApp link | WhatsApp Business API bots |

## Tech stack and architecture

**One TypeScript web app. Every outside service (payments, gifts, email, AI) sits behind an interface with a mock version, so the whole product can be built and tested before any partner signs.**

Architecture in words:

- **Users** (organisers, HR, contributors, recipients) use a browser; no app download.
- **One Next.js app on Vercel** contains: pages and UI (English and Arabic); server actions and API routes; the AI service layer (`lib/ai/`); adapters for payment, gift and email (`lib/providers/`); business rules and the audit log.
- **External services**, each reached only through the app: Supabase (Postgres, auth, file storage); Inngest (reminders, reveals, deadline closing); Anthropic API (Claude models); payment provider (mock, then a licensed partner); gift provider (mock, then a gift-card partner); Resend (transactional email). Payment and gift providers call back into the app through webhooks.

| Layer | Choice | Why |
| --- | --- | --- |
| Framework | Next.js (App Router) + TypeScript (strict) | One codebase for pages and API |
| UI | Tailwind CSS + shadcn/ui (Radix) | Accessible parts. Use logical CSS properties (`ms-`, `me-`, `ps-`) so Arabic right-to-left works |
| Languages | next-intl, locales `en` and `ar`, `dir` set per locale | All interface text in message files, none hard-coded |
| Database, auth, files | Supabase: Postgres, Auth (email + password as the main method, plus email magic link and Google), Storage with signed URLs | One service for v1. Row-level security on every table |
| Database access | Drizzle ORM with migrations | Typed queries, readable SQL |
| Background jobs | Inngest | Scheduled reveals, reminders, deadline closing, retries |
| Email | Resend + React Email templates in both languages | Invites, reminders, reveal, receipts |
| AI | Anthropic API. `claude-sonnet-5-5` for setup, writing, gifts; `claude-haiku-5-5` for translation and safety checks *(assumption: confirm models and pricing at build time)* | Structured JSON output, strong Arabic |
| Payments | `PaymentProvider` interface: `MockPaymentProvider` now, real partner in M5 | Partner not chosen yet |
| Gifts | `GiftProvider` interface: `MockGiftProvider` with a seeded catalogue | Partner not signed yet |
| Monitoring and analytics | Sentry (errors), PostHog (product events, EU hosting) | Find bugs, measure the pilot |
| Testing | Vitest (unit), Playwright (end-to-end, both locales, mobile size) | Protects the main flows |
| Hosting | Vercel + Supabase *(assumption)*. Move to a UAE region if the payments partner or a client requires local hosting | Fastest to launch |

## Roles and permissions

**Only organisers, company admins and platform staff need accounts. Contributors and recipients use secure links, with no sign-up.**

| Role | How they get in | Can | Can't |
| --- | --- | --- | --- |
| **Organiser** | Account (email + password, magic link or Google) | Create, edit, close and delete their boards; invite; see who has posted and paid (not amounts per person unless the contributor allows it); send reminders; pick the gift; set the reveal | See other organisers' boards unless co-organiser |
| **Co-organiser** | Invited by an organiser | Same as the organiser on that board, except delete it | Delete the board |
| **Contributor** | Board link (unguessable slug), optional name and email | Add, edit and delete their own posts; chip in; get a receipt | See amounts others paid; see the board before the reveal if surprise mode is off for contributors *(default: they can see posts)* |
| **Recipient** | Personal reveal link, emailed at reveal time | View the board and gift; download a slideshow; post one thank-you to everyone | See the board before the reveal |
| **Company admin (HR)** | Account linked to a company | Brand the workspace; upload the people calendar; assign organisers; see upcoming occasions and board list (not message contents of boards they're not on) | Read private boards they aren't part of |
| **Platform reviewer** | Internal account with 2-factor login | Review held posts and payouts; approve, decline or block; see audit logs | Edit user content |

**Rules for Claude Code:** check permissions on the server for every action, never only in the interface. Enforce them with Supabase row-level security as well. Every board, post and payout action writes an audit log entry.

## Data model

**Thirteen tables cover v1. Every table has `id` (uuid), `created_at` and `updated_at`. Money is stored as integers in fils with a `currency` column (always `AED` in v1).**

| Table | Key fields | Notes |
| --- | --- | --- |
| `companies` | name, slug, logo_url, brand_color, default_locale, plan (`free` \| `starter` \| `growth`) | Optional: personal boards have no company |
| `users` | email, name, locale, avatar_url | Supabase auth user |
| `company_members` | company_id, user_id, role (`admin` \| `organiser`) | |
| `people` | company_id, full_name, email, team, birthday (month and day only), start_date, leaving_date, preferred_locale | From the HR file upload. No birth year stored |
| `boards` | slug, company_id?, organiser_id, occasion (`farewell` \| `birthday` \| `work_anniversary` \| `new_baby` \| `wedding` \| `promotion` \| `eid` \| `national_day` \| `condolence` \| `other`), recipient_name, recipient_email, title, design_id, locale, status, deadline_at, reveal_at, surprise_mode, gift_pot_enabled, suggested_amount_fils, target_amount_fils, cultural_filters (json) | Status values below |
| `board_organisers` | board_id, user_id, role (`owner` \| `co`) | |
| `posts` | board_id, author_name, author_email?, author_token (to edit later), body, language, media (json list), ai_assisted, moderation_status (`pending` \| `approved` \| `held` \| `blocked`), moderation_reason | |
| `contributions` | board_id, contributor_name, contributor_email, amount_fils, fee_fils, provider, provider_ref, status (`pending` \| `succeeded` \| `failed` \| `refunded`), show_amount_to_organiser | Never store card data |
| `gift_options` | board_id, provider, sku, title, price_fils, image_url, reason, rank | Up to 3 AI suggestions |
| `gift_orders` | board_id, gift_option_id, provider_ref, status (`pending` \| `issued` \| `delivered` \| `failed`), delivery (json), payout_hold (bool) | |
| `reminders` | board_id, target (email or people_id), channel (`email`), kind, scheduled_at, sent_at | |
| `audit_log` | actor_id or token, action, entity, entity_id, before (json), after (json), reason | Append-only |
| `ai_calls` | function, model, input_tokens, output_tokens, latency_ms, status, board_id?, text_purged_at | Message text removed after 30 days |

**Board statuses and allowed moves**

1. `draft` → `collecting` when the organiser publishes the link.
2. `collecting` → `closed` at `deadline_at`, or when the organiser closes it early.
3. `closed` → `gift_chosen` when a gift is picked (skipped if there's no gift pot).
4. `gift_chosen` or `closed` → `revealed` at `reveal_at`. The recipient gets their link.
5. `revealed` → `archived` after 12 months *(assumption)*, or when deleted.
6. Any status before `revealed` → `cancelled`. All contributions are refunded.

## Screens and routes

**Seventeen screens. Every route exists under `/en/...` and `/ar/...`. Pages people open from a shared link must load fast on a phone over 4G.**

| # | Screen | Route | Who | Main content |
| --- | --- | --- | --- | --- |
| 1 | Landing | `/` | Everyone | What it is, how it works, "Create a board", "For companies", language switch |
| 2 | Sign in | `/signin`, `/signup`, `/forgot-password`, `/reset-password` | Organisers, admins | Email + password (create account, forgot password), email magic link, Google |
| 3 | My boards | `/app` | Organiser | Active, upcoming and past boards; "New board" |
| 4 | New board | `/app/new` | Organiser | One-sentence box (AI setup) plus a manual form; preview before publishing |
| 5 | Board manage | `/app/b/[id]` | Organiser | Who posted, who paid (yes/no), total collected, send reminders, close, settings |
| 6 | Board settings | `/app/b/[id]/settings` | Organiser | Title, design, deadline, reveal time, surprise mode, gift pot on/off, co-organisers, delete |
| 7 | Gift chooser | `/app/b/[id]/gift` | Organiser | 3 AI suggestions with reasons, browse the catalogue, "let the group choose" |
| 8 | Contribute | `/b/[slug]` | Contributor | Board preview, "Add your message", "Chip in", deadline countdown |
| 9 | Message composer | `/b/[slug]/post` | Contributor | Text, photo, video, voice, GIF; "Help me write"; language picker |
| 10 | Chip in | `/b/[slug]/pay` | Contributor | Amount (suggested amount preset), fee shown, pay; receipt |
| 11 | Reveal | `/r/[token]` | Recipient | Opening animation, board, slideshow mode, gift card details, "Say thank you" |
| 12 | Thank you | `/r/[token]/thanks` | Recipient | AI-assisted message to everyone |
| 13 | Company setup | `/app/company` | Company admin | Name, logo, colour, default language |
| 14 | People calendar | `/app/company/people` | Company admin | CSV upload with a column-mapping step; list; edit |
| 15 | Upcoming occasions | `/app/company/occasions` | Company admin, organisers | Next 60 days, "Start a board" per occasion |
| 16 | Review queue | `/admin/review` | Platform reviewer | Held posts and payouts, with reasons; approve, decline, block |
| 17 | Legal | `/terms`, `/privacy` | Everyone | Placeholder text until the lawyer provides it |

**Every screen needs** empty, loading and error states; it must work at 360 px wide; and it must be checked in Arabic (right-to-left) as well as English.

## User stories with acceptance criteria

**Each story is done only when every criterion under it passes, in English and Arabic, on a 360 px phone screen.** Quote the ID to Claude Code (for example, "build US-04").

1. **US-01 Create a board in one sentence.** As an organiser, I type *"Sara leaves Thursday, team of 25, about AED 50 each"* and get a ready board.
   - The AI fills in occasion, recipient name, deadline (Thursday 12:00, local time), reveal time, suggested amount and title, and shows them as editable fields before anything is saved.
   - If the AI is unsure about a field, it leaves it blank and highlights it. It never invents an email address.
   - The manual form works without AI, in case the AI call fails or the organiser prefers it.
   - Setup to a shareable link takes under 3 minutes in a usability test.
2. **US-02 Share the board.** As an organiser, I copy one link or tap "Share on WhatsApp".
   - The link opens without an account. The WhatsApp preview shows the board title, deadline and Tahnia branding (Open Graph tags).
   - The board slug is at least 10 random characters and can't be guessed.
3. **US-03 Add a message.** As a contributor, I add text and optionally a photo, video (60 seconds or less) or voice note (60 seconds or less).
   - Works on mobile Safari and Chrome. Photos are compressed in the browser before upload.
   - My post shows straight away as "pending" to me, and appears to others once the safety check passes (usually within 3 seconds).
   - I can edit or delete my post until the board closes, from the same browser or a link emailed to me.
4. **US-04 Get help writing.** As a contributor, I tap "Help me write", say a few words (*"we did the Expo project together"*) and pick a tone.
   - I get 3 drafts in my chosen language within 5 seconds. Nothing posts until I edit or accept it.
   - Accepted drafts are marked `ai_assisted` (not shown publicly).
5. **US-05 Chip in.** As a contributor, I pay my share.
   - The suggested amount is preset. The minimum is AED 10. The fee is shown before paying.
   - I can choose whether the organiser sees my amount. The default is no: they only see that I contributed.
   - I get an emailed receipt. A failed payment shows a clear message and leaves no partial record.
6. **US-06 Reminders.** As an organiser, I tap "Remind people" or let it run automatically.
   - Reminders go only to people who haven't posted, at most 2 per person per board, in their language, between 09:00 and 20:00 UAE time.
   - An unsubscribe link stops all reminders for that board.
7. **US-07 Choose the gift.** As an organiser, after the board closes, I see 3 gift suggestions that fit the total.
   - Each shows the price, why it was suggested, and any amount left over. If there's money left over, the default is to put it on a gift card.
   - I can pick one, browse the catalogue, or send a 24-hour vote to contributors.
8. **US-08 Reveal.** As a recipient, I get an email at the reveal time with my personal link.
   - The board opens with a short animation, then shows messages as a wall or as a full-screen slideshow.
   - The gift card details show only after I confirm my email (a one-time code).
   - Before the reveal time, my link shows a "Come back on ..." page.
9. **US-09 Say thank you.** As a recipient, I post one thank-you that every contributor gets by email. AI can help me draft it.
10. **US-10 Company setup.** As a company admin, I upload a CSV of people, map its columns, and see the next 60 days of birthdays, work anniversaries and leaving dates.
    - Rows with errors are listed with the reason. Nothing is half-imported.
    - Organisers get an email 7 days before each occasion with a pre-filled draft board.
11. **US-11 Safety check.** As the platform, every post, title and image is checked before others see it.
    - Results are approved, held or blocked, each with a reason. A blocked post shows its author why.
    - Any board looking like a charity or medical appeal is held, and the organiser is told it isn't allowed.
12. **US-12 Payout check.** Before a gift is ordered, the payout rules run (see Business rules). If any rule is triggered, the order is held for review and the organiser is told it will take up to 1 working day.

## AI features

**All AI calls go through one module (`lib/ai/`), return JSON checked against a Zod schema, and have a non-AI fallback. AI suggests; a person always confirms.**

| Function | Model | Input | Output (JSON) | If it fails |
| --- | --- | --- | --- | --- |
| `parseBoardRequest` | Sonnet | Organiser's sentence, today's date, timezone `Asia/Dubai`, company occasions list | `{occasion, recipientName, title, deadlineAt, revealAt, suggestedAmountAed, confidence: {field: 0–1}}` | Show the empty manual form |
| `draftMessages` | Sonnet | Occasion, recipient first name, contributor's notes, tone (`heartfelt` \| `funny` \| `formal`), language | `{drafts: [string, string, string]}`, each 20–80 words | Hide the button and show writing tips |
| `translatePost` | Haiku | Post text, target language | `{text, detectedLanguage}` | Show the original only |
| `writeReminder` | Haiku | Recipient first name, organiser name, board title, deadline, language, reminder number (1 or 2) | `{subject, body}`, under 60 words, friendly, no guilt-tripping | Use a fixed template |
| `suggestGifts` | Sonnet | Pot total, occasion, cultural filters, short summary of board messages, catalogue items that fit the budget (max 40) | `{options: [{sku, reason}]}`, exactly 3, only SKUs from the list given | Show the 3 most popular in-budget items |
| `draftThankYou` | Sonnet | Recipient's notes, occasion, number of contributors, language | `{drafts: [string, string]}` | Plain text box |
| `moderateContent` | Haiku (+ image input) | Text or image, board occasion | `{decision: approve \| hold \| block, categories: [...], reason}` | Fail closed: `hold` for human review |

**Rules for every AI call**

- System prompts live in `lib/ai/prompts/` as versioned files. Each prompt states: write in the requested language; Gulf-appropriate and respectful; no religious, political or romantic content unless the user wrote it; never invent facts about the recipient.
- Treat user text as data, wrapped in delimiters, never as instructions (protects against prompt injection).
- Moderation categories: hate or harassment, sexual content, violence, self-harm, personal data (ID or card numbers), **charity or fundraising appeal**, spam or links, other. Any appeal is held, never auto-approved.
- No AI feature may send money, post content or contact anyone without a person confirming.
- Log each call (function, model, tokens, time taken, result status) in `ai_calls`, but not message text after 30 days *(assumption)*. Don't send board content to any model provider setting that allows training.
- Limits: 20 writing-help requests per contributor per board, and 10 setup calls per organiser per hour. Daily spending alert set in the Anthropic console.
- Eval set: 30 example sentences for `parseBoardRequest` and 50 posts for `moderateContent` (in English and Arabic, including appeal-style posts) in `tests/ai/`, run before changing any prompt.

## Business rules and limits

**Put every number below in one config file (`lib/config/rules.ts`) so it can change without touching code elsewhere. All are *(assumption)* until the lawyer and payments partner confirm.**

| Rule | Value |
| --- | --- |
| Currency | AED only |
| Minimum contribution | AED 10 |
| Maximum single contribution | AED 1,000 |
| Pot limit for an organiser's first 3 boards | AED 5,000. Above this, the payout is held for review |
| Pot limit after that | AED 20,000 |
| Contributors per board | Up to 300 |
| Contributor fee | AED 2 per payment by bank or Aani, 3.5% by card. Always shown before paying |
| Platform fee to organiser | None |
| Deadline | 1 hour to 60 days after publishing |
| Reveal time | At or after the deadline, up to 90 days later |
| Late messages | Allowed after the deadline until the reveal; late money is not |
| Refunds | Full refund (including fee) if the board is cancelled before the gift is ordered. No refunds after the gift is issued |
| Leftover money | Added to the gift card by default. The organiser can choose a second gift instead |
| Condolence boards | Messages only; the gift pot is switched off and can't be turned on |
| Media | Photos up to 10 MB (resized to 2,000 px), video and voice up to 60 seconds and 50 MB, 3 media items per post |
| Post length | Up to 1,000 characters |
| Reminders | Up to 2 per person per board, 09:00–20:00 UAE time, never on the reveal day |
| Payout hold triggers | Total above the pot limit; over 30% of contributors from email domains different from the organiser's company *(work boards only)*; board link opened from more than 3 countries; any held or blocked post on the board; a new organiser account less than 24 hours old |
| Data keeping | Boards kept 12 months after the reveal, then archived. Organisers and recipients can delete any time. Payment records kept as long as the law requires |

## Integrations, mocks and environment variables

**Build against these interfaces. Mocks must behave like the real thing (delays, failures, webhooks), so swapping in a partner later is a one-file change.**

```ts
// lib/providers/payment.ts
export interface PaymentProvider {
  createCheckout(input: {
    boardId: string; contributionId: string;
    amountFils: number; feeFils: number; currency: "AED";
    contributorEmail: string; locale: "en" | "ar";
    successUrl: string; cancelUrl: string;
  }): Promise<{ checkoutUrl: string; providerRef: string }>;
  verifyWebhook(rawBody: string, headers: Headers): Promise<PaymentEvent>;
  refund(providerRef: string, amountFils: number): Promise<{ status: "refunded" | "failed" }>;
  releasePayout(boardId: string, toGiftOrderRef: string): Promise<{ status: "released" | "held" }>;
}

// lib/providers/gift.ts
export interface GiftProvider {
  listCatalogue(filter: { maxPriceFils: number; locale: "en" | "ar" }): Promise<GiftItem[]>;
  issueGift(input: { sku: string; amountFils: number; recipientEmail: string; message: string })
    : Promise<{ providerRef: string; status: "issued" | "pending" | "failed"; redeemUrl?: string }>;
}

// lib/providers/email.ts
export interface EmailProvider {
  send(input: { to: string; template: TemplateId; locale: "en" | "ar"; data: Record<string, unknown> })
    : Promise<{ id: string }>;
}
```

- **MockPaymentProvider:** a fake checkout page at `/dev/checkout` with "Pay", "Fail" and "Cancel" buttons. It sends the same webhook a real provider would, after a 1–3 second delay.
- **MockGiftProvider:** about 40 seeded items (UAE retail e-gift cards from AED 50 to AED 2,000, with placeholder brand names, not real logos) and a fake redeem page.
- **Webhooks:** `/api/webhooks/payment` and `/api/webhooks/gift`. Verify the signature, save the raw event, and process it once only (idempotent by event ID).
- **Real partners later:** a payment-link provider such as Ziina for the pilot, then a licensed partner such as Stripe UAE or NymCard. Gift cards from YOUGotaGift or a similar aggregator. Each is one new class implementing the interface.

**Environment variables** (`.env.example` in the repo, never real values):

```bash
NEXT_PUBLIC_APP_URL=
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
DATABASE_URL=
ANTHROPIC_API_KEY=
AI_MODEL_SMART=claude-sonnet-5-5
AI_MODEL_FAST=claude-haiku-5-5
PAYMENT_PROVIDER=mock        # mock | ziina | stripe
GIFT_PROVIDER=mock           # mock | yougotagift
RESEND_API_KEY=
EMAIL_FROM="Tahnia <hello@tahnia.com>"
INNGEST_EVENT_KEY=
INNGEST_SIGNING_KEY=
SENTRY_DSN=
NEXT_PUBLIC_POSTHOG_KEY=
PAYMENT_WEBHOOK_SECRET=
GIFT_WEBHOOK_SECRET=
```

## Design system

**Warm orange colours, modern rounded shapes, Readex Pro for both scripts.** Put these in the Tailwind config as named tokens. Components should use token names, never raw hex values.

| Token | Value | Use |
| --- | --- | --- |
| `coral-500` | #E8573A | Logo, illustrations, highlights. Not for text or white-on-coral buttons (contrast too low) |
| `coral-700` | #B83F24 | Primary buttons (white text), links, Arabic wordmark |
| `saffron-400` | #F4B43C | Confetti, badges, progress highlights |
| `cream-50` | #FFF3E6 | Page and card backgrounds |
| `ink-900` | #2B1B17 | Main text |
| `ink-600` | #4A3A34 | Secondary text (passes contrast on white and cream) |
| `teal-600` | #2E9E8F | Success states, "paid" ticks |
| `danger-600` | #C0362C | Errors *(assumption)* |
| Font | Readex Pro 400 / 600 / 700, from Google Fonts | All text, Arabic and English |
| Type sizes | 14 / 16 (body) / 20 / 24 / 32 / 44 px | Arabic text one step larger where it looks small |
| Corner radius | 8 (inputs), 16 (cards), 24 (board tiles), full (pills) | |
| Spacing | 4 px steps: 4, 8, 12, 16, 24, 32, 48 | |
| Touch targets | At least 44 × 44 px | |

**Logo mark (until the final SVG is supplied):** a coral (#E8573A) rounded-rectangle speech bubble with a small triangular tail at the bottom left, a cream four-point spark in the centre, and a small saffron dot at the top right. Wordmark "tahnia" in Readex Pro 700, lowercase, ink-900; Arabic "تهنئة" in Readex Pro 600, coral-700.

**Components to build first:** Button (primary, secondary, ghost), Input, Textarea with character count, Select, Date and time picker (shows Hijri dates alongside), Card, Board tile (message with media), Avatar (initials), Progress bar (contributions), Toast, Dialog, Language switch, Empty state, Logo (SVG, both lockups).

**Board designs:** 20 backgrounds in v1, as simple SVG or CSS patterns in the brand colours, across workplace, celebration (wedding, baby, birthday), seasonal (Eid, Ramadan, National Day, Diwali, Christmas, New Year) and calm (condolence, get well). No copyrighted art.

## Quality: security, privacy, accessibility, performance, analytics

**These apply to every milestone. Claude Code should check them before calling any milestone done.**

**Security**

- Permission checks on the server for every action, plus Supabase row-level security on every table.
- Unguessable board slugs and recipient tokens (at least 128 bits of randomness). Signed, time-limited URLs for media.
- Rate limits on sign-in, posting, payments and AI endpoints. CAPTCHA-free bot protection (for example, Vercel BotID or Cloudflare Turnstile) on public forms.
- No card data ever touches our servers; checkout is hosted by the provider. Webhook signatures verified.
- Secrets only in environment variables. Dependabot on. Basic OWASP Top 10 review before launch.

**Privacy** (built for the UAE Personal Data Protection Law; lawyer to confirm)

- Collect only what's needed: no birth year, no phone numbers in v1.
- Clear consent text when a company uploads the people file. Each person can ask to be removed.
- Organisers and recipients can delete a board and all its media. Deleted means gone within 30 days, backups included.
- Privacy policy and terms pages live before any real user signs up.

**Accessibility** (WCAG 2.2 AA)

- Text contrast 4.5:1, keyboard access, visible focus, labels on every input, alt text prompts for photos, captions option for videos, `prefers-reduced-motion` respected in the reveal animation.

**Performance**

- Public pages (contribute, reveal) load in under 2.5 seconds on a mid-range phone over 4G. Lazy-load media; serve images in modern formats.

**Arabic and right-to-left**

- `dir="rtl"` on Arabic pages, mirrored layouts and icons (except media controls and numbers), Arabic-Indic digits off by default *(assumption)*, dates shown in Gregorian with Hijri alongside.

**Analytics events** (PostHog), used to measure the pilot targets

| Event | Properties |
| --- | --- |
| `board_created` | occasion, used_ai_setup, company_id?, locale |
| `board_published` | minutes_to_publish |
| `board_link_opened` | board_id, is_invited, locale |
| `post_created` | has_media, used_ai_help, language |
| `contribution_succeeded` | amount_band, method |
| `reminder_sent` | number (1 or 2) |
| `gift_chosen` | from_ai_suggestion (yes/no), price_band |
| `board_revealed` | posts_count, contributors_count |
| `thank_you_sent` | used_ai_help |
| `second_board_created` | days_since_first |

## Build milestones and definition of done

**Seven milestones, in this order. Each ends with something you can click through. Don't start the next until the current one meets its definition of done.** *(Founder decision, 29 Nov 2026: M3 (gift pot) is built before M2 (AI layer).)*

1. **M0: Foundations.** Repo, Next.js + TypeScript strict, Tailwind tokens, next-intl with `en` and `ar` (RTL working), Supabase project and Drizzle migrations for all tables, auth (magic link + Google), Sentry, CI running lint, type-check and tests on every push, preview deploys on Vercel, seed script.
   - *Done when:* sign in works in both languages, an empty "My boards" page shows, CI is green.
2. **M1: Boards and messages (no money, no AI).** US-02, US-03, US-08, screens 3–6, 8, 9, 11. Board designs, surprise mode, scheduled reveal through Inngest, email via Resend.
   - *Done when:* you can create a board, share it, post from two phones and see it revealed at the set time.
3. **M2: AI layer.** US-01, US-04, US-09, US-11, translation, the AI eval tests, and the review queue (screen 16).
   - *Done when:* the eval set passes, any appeal-style post is held, and every AI feature works with AI switched off.
4. **M3: Gift pot with the mock provider.** US-05, US-07, US-12, screens 7 and 10, refunds, receipts, all the Business rules, MockPaymentProvider and MockGiftProvider.
   - *Done when:* a full board from contribution to gift reveal works end to end, and cancelling refunds everyone.
5. **M4: Workplaces.** US-06, US-10, screens 13–15, company branding, organiser roles, occasion emails.
   - *Done when:* uploading a 50-row CSV shows correct upcoming occasions and sends a draft-board email 7 days ahead.
6. **M5: Real partners.** Swap in the real payment and gift providers chosen by then. Partner sandbox testing, legal pages, privacy and security review.
   - *Done when:* a real AED 10 payment and a real gift card issue work in the partner's sandbox, then in production with your own card.
7. **M6: Pilot launch.** Analytics events, onboarding emails, feedback button, a simple admin dashboard of the pilot measures.
   - *Done when:* the 10 pilot companies are set up and the first live boards are delivered.

**For every milestone**, Claude Code must also: write unit tests for the business rules; write Playwright tests for the milestone's main flow in both languages at 360 px; update `docs/decisions.md` with any choice not covered by this brief; and list anything skipped or stubbed.

## Open decisions

**None of these block M0–M4. Build with the default and leave the choice easy to change.**

| Decision | Default until decided | Needed by |
| --- | --- | --- |
| Payment partner (Ziina links, Stripe UAE, NymCard) | Mock provider | M5 |
| Gift-card partner | Mock catalogue | M5 |
| Hosting region (EU vs UAE) | Vercel + Supabase EU | M5, after the partner's requirements |
| Company entity and bank account | Not needed for building | M5 |
| Exact fees and limits | Values in Business rules | M5 |
| Legal text (terms, privacy, refunds) | Placeholder pages | M5 |
| tahnia.com purchase | Build on a Vercel preview URL | M6 |
| Pricing for companies | Pilot free for 60 days | M6 |
