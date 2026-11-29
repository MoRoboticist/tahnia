/**
 * Board designs — docs/brief.md → Design system → Board designs.
 * 20 backgrounds as CSS patterns in the brand colours (no copyrighted art),
 * across workplace, celebration, seasonal and calm. Names live in the message
 * files under `designs.<id>`.
 */
import type { CSSProperties } from "react";

export type Occasion =
  | "farewell"
  | "birthday"
  | "work_anniversary"
  | "new_baby"
  | "wedding"
  | "promotion"
  | "eid"
  | "national_day"
  | "condolence"
  | "other";

export const occasions: readonly Occasion[] = [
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
];

export type DesignCategory = "workplace" | "celebration" | "seasonal" | "calm";

export type Design = {
  id: string;
  category: DesignCategory;
  /** Page background behind the board's message tiles. */
  style: CSSProperties;
};

// Brand colours as CSS variables from the Tailwind theme (app/globals.css).
const c = {
  coral: "var(--color-coral-500)",
  coralDeep: "var(--color-coral-700)",
  saffron: "var(--color-saffron-400)",
  cream: "var(--color-cream-50)",
  ink: "var(--color-ink-900)",
  teal: "var(--color-teal-600)",
  white: "var(--color-white)",
};

/** Mix a brand colour with transparency, e.g. tint(c.coral, 20) → 20% coral. */
const tint = (colour: string, percent: number) =>
  `color-mix(in srgb, ${colour} ${percent}%, transparent)`;

export const designs: readonly Design[] = [
  // Workplace
  {
    id: "workplace-confetti",
    category: "workplace",
    style: {
      backgroundColor: c.cream,
      backgroundImage: `radial-gradient(${tint(c.coral, 35)} 2px, transparent 2.5px), radial-gradient(${tint(c.saffron, 55)} 2px, transparent 2.5px)`,
      backgroundSize: "36px 36px, 36px 36px",
      backgroundPosition: "0 0, 18px 18px",
    },
  },
  {
    id: "workplace-grid",
    category: "workplace",
    style: {
      backgroundColor: c.cream,
      backgroundImage: `linear-gradient(${tint(c.ink, 6)} 1px, transparent 1px), linear-gradient(90deg, ${tint(c.ink, 6)} 1px, transparent 1px)`,
      backgroundSize: "28px 28px",
    },
  },
  {
    id: "workplace-stripes",
    category: "workplace",
    style: {
      backgroundColor: c.cream,
      backgroundImage: `repeating-linear-gradient(135deg, ${tint(c.coral, 10)} 0 14px, transparent 14px 28px)`,
    },
  },
  {
    id: "workplace-teal",
    category: "workplace",
    style: {
      backgroundColor: tint(c.teal, 12),
      backgroundImage: `radial-gradient(circle at 20% 10%, ${tint(c.teal, 25)} 0, transparent 40%), radial-gradient(circle at 85% 90%, ${tint(c.saffron, 35)} 0, transparent 35%)`,
    },
  },

  // Celebration
  {
    id: "celebration-balloons",
    category: "celebration",
    style: {
      backgroundColor: c.cream,
      backgroundImage: `radial-gradient(circle at 15% 20%, ${tint(c.coral, 30)} 0 40px, transparent 41px), radial-gradient(circle at 80% 15%, ${tint(c.saffron, 45)} 0 32px, transparent 33px), radial-gradient(circle at 70% 80%, ${tint(c.teal, 25)} 0 48px, transparent 49px)`,
    },
  },
  {
    id: "celebration-sunburst",
    category: "celebration",
    style: {
      backgroundColor: c.cream,
      backgroundImage: `repeating-conic-gradient(from 0deg at 50% 0%, ${tint(c.saffron, 30)} 0 10deg, transparent 10deg 20deg)`,
    },
  },
  {
    id: "celebration-wedding",
    category: "celebration",
    style: {
      backgroundColor: c.white,
      backgroundImage: `radial-gradient(${tint(c.saffron, 45)} 1.5px, transparent 2px), linear-gradient(180deg, ${tint(c.cream, 100)}, ${c.white})`,
      backgroundSize: "22px 22px, 100% 100%",
    },
  },
  {
    id: "celebration-baby",
    category: "celebration",
    style: {
      backgroundColor: tint(c.teal, 8),
      backgroundImage: `radial-gradient(circle, ${tint(c.white, 90)} 0 6px, transparent 7px)`,
      backgroundSize: "40px 40px",
    },
  },
  {
    id: "celebration-birthday",
    category: "celebration",
    style: {
      backgroundColor: c.cream,
      backgroundImage: `linear-gradient(45deg, ${tint(c.coral, 18)} 25%, transparent 25%), linear-gradient(-45deg, ${tint(c.saffron, 30)} 25%, transparent 25%)`,
      backgroundSize: "30px 30px",
    },
  },
  {
    id: "celebration-promotion",
    category: "celebration",
    style: {
      backgroundColor: c.cream,
      backgroundImage: `linear-gradient(160deg, ${tint(c.saffron, 40)} 0%, transparent 45%), linear-gradient(340deg, ${tint(c.coral, 25)} 0%, transparent 50%)`,
    },
  },

  // Seasonal
  {
    id: "seasonal-eid",
    category: "seasonal",
    style: {
      backgroundColor: tint(c.teal, 10),
      backgroundImage: `radial-gradient(circle at 80% 18%, ${tint(c.saffron, 80)} 0 22px, transparent 23px), radial-gradient(${tint(c.saffron, 50)} 1.5px, transparent 2px)`,
      backgroundSize: "100% 100%, 34px 34px",
    },
  },
  {
    id: "seasonal-ramadan",
    category: "seasonal",
    style: {
      backgroundColor: tint(c.ink, 8),
      backgroundImage: `radial-gradient(${tint(c.saffron, 70)} 1.5px, transparent 2px), radial-gradient(circle at 15% 15%, ${tint(c.saffron, 40)} 0 30px, transparent 31px)`,
      backgroundSize: "26px 26px, 100% 100%",
    },
  },
  {
    id: "seasonal-national-day",
    category: "seasonal",
    style: {
      backgroundColor: c.cream,
      backgroundImage: `linear-gradient(90deg, ${tint(c.coralDeep, 35)} 0 10px, transparent 10px), repeating-linear-gradient(180deg, ${tint(c.teal, 14)} 0 18px, transparent 18px 36px, ${tint(c.ink, 8)} 36px 54px)`,
    },
  },
  {
    id: "seasonal-diwali",
    category: "seasonal",
    style: {
      backgroundColor: c.cream,
      backgroundImage: `radial-gradient(circle, ${tint(c.saffron, 70)} 0 3px, ${tint(c.coral, 25)} 4px 7px, transparent 8px)`,
      backgroundSize: "44px 44px",
    },
  },
  {
    id: "seasonal-christmas",
    category: "seasonal",
    style: {
      backgroundColor: c.white,
      backgroundImage: `radial-gradient(${tint(c.teal, 35)} 2px, transparent 2.5px), radial-gradient(${tint(c.coral, 35)} 2px, transparent 2.5px)`,
      backgroundSize: "30px 30px, 30px 30px",
      backgroundPosition: "0 0, 15px 15px",
    },
  },
  {
    id: "seasonal-new-year",
    category: "seasonal",
    style: {
      backgroundColor: tint(c.ink, 6),
      backgroundImage: `repeating-conic-gradient(from 45deg at 50% 50%, ${tint(c.saffron, 25)} 0 15deg, transparent 15deg 30deg)`,
    },
  },

  // Calm
  {
    id: "calm-sand",
    category: "calm",
    style: {
      backgroundColor: c.cream,
      backgroundImage: `linear-gradient(180deg, ${c.white}, ${c.cream})`,
    },
  },
  {
    id: "calm-condolence",
    category: "calm",
    style: {
      backgroundColor: c.white,
      backgroundImage: `linear-gradient(180deg, ${tint(c.ink, 4)}, ${tint(c.ink, 8)})`,
    },
  },
  {
    id: "calm-get-well",
    category: "calm",
    style: {
      backgroundColor: tint(c.teal, 6),
      backgroundImage: `radial-gradient(circle at 50% 120%, ${tint(c.teal, 18)} 0, transparent 60%)`,
    },
  },
  {
    id: "calm-waves",
    category: "calm",
    style: {
      backgroundColor: c.cream,
      backgroundImage: `repeating-radial-gradient(circle at 0 100%, ${tint(c.teal, 8)} 0 12px, transparent 12px 28px)`,
    },
  },
];

export const designIds = designs.map((d) => d.id);
export const designCategories: readonly DesignCategory[] = ["workplace", "celebration", "seasonal", "calm"];

const byId = new Map(designs.map((d) => [d.id, d]));

/** Looks up a design; unknown IDs (e.g. "default") fall back to the plain sand design. */
export function getDesign(id: string | null | undefined): Design {
  return (id && byId.get(id)) || byId.get("calm-sand")!;
}

const defaultByOccasion: Record<Occasion, string> = {
  farewell: "workplace-confetti",
  birthday: "celebration-birthday",
  work_anniversary: "workplace-stripes",
  new_baby: "celebration-baby",
  wedding: "celebration-wedding",
  promotion: "celebration-promotion",
  eid: "seasonal-eid",
  national_day: "seasonal-national-day",
  condolence: "calm-condolence",
  other: "workplace-confetti",
};

export function defaultDesignFor(occasion: Occasion): string {
  return defaultByOccasion[occasion];
}

/** Condolence boards only offer the calm designs. */
export function designsFor(occasion: Occasion): readonly Design[] {
  return occasion === "condolence" ? designs.filter((d) => d.category === "calm") : designs;
}
