/**
 * Safety check for posts and titles.
 *
 * M1 placeholder: the AI check (`moderateContent`, docs/brief.md → AI features)
 * arrives in M2. Until then posts are approved, EXCEPT anything that looks like a
 * charity or fundraising appeal, which is held (CLAUDE.md: appeals are never
 * allowed; moderation holds them). See docs/decisions.md.
 */
export type ModerationResult = {
  decision: "approve" | "hold" | "block";
  categories: string[];
  reason: string | null;
};

const APPEAL_PATTERNS: RegExp[] = [
  /\bdonat(e|ion|ions|ing)\b/i,
  /\bfund ?rais(e|er|ing)\b/i,
  /\bcharit(y|ies|able)\b/i,
  /\bgo ?fund ?me\b/i,
  /\bmedical (bills?|treatment|expenses)\b/i,
  /\bplease (help|support) .* (pay|cover|afford)\b/i,
  /\bzakat\b/i,
  /تبرع|تبرعات|التبرع/,
  /جمع (ال)?(أموال|تبرعات)/,
  /صدقة|زكاة/,
  /علاج.*(تكاليف|مصاريف)/,
];

export function moderateText(text: string): ModerationResult {
  if (APPEAL_PATTERNS.some((re) => re.test(text))) {
    return { decision: "hold", categories: ["charity_appeal"], reason: "charity_appeal" };
  }
  return { decision: "approve", categories: [], reason: null };
}

/** Maps a decision to the posts.moderation_status value. */
export function moderationStatusFor(result: ModerationResult): "approved" | "held" | "blocked" {
  return result.decision === "approve" ? "approved" : result.decision === "hold" ? "held" : "blocked";
}
