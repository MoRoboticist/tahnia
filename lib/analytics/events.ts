/**
 * PostHog event names and properties from docs/brief.md → Analytics events.
 * Nothing sends these yet: capture calls are added in M6.
 */
export type AnalyticsEvents = {
  board_created: { occasion: string; used_ai_setup: boolean; company_id?: string; locale: "en" | "ar" };
  board_published: { minutes_to_publish: number };
  board_link_opened: { board_id: string; is_invited: boolean; locale: "en" | "ar" };
  post_created: { has_media: boolean; used_ai_help: boolean; language: string };
  contribution_succeeded: { amount_band: string; method: string };
  reminder_sent: { number: 1 | 2 };
  gift_chosen: { from_ai_suggestion: boolean; price_band: string };
  board_revealed: { posts_count: number; contributors_count: number };
  thank_you_sent: { used_ai_help: boolean };
  second_board_created: { days_since_first: number };
};

export type AnalyticsEventName = keyof AnalyticsEvents;
