import { Inngest } from "inngest";

/** Background jobs (docs/brief.md → Background jobs: Inngest). */
export const inngest = new Inngest({ id: "tahnia" });

/**
 * Whether events can be sent: in production that needs INNGEST_EVENT_KEY; locally,
 * INNGEST_DEV=1 with `npx inngest-cli dev` running. Otherwise scheduling is skipped
 * and boards still move on time when they are opened.
 */
export function inngestEnabled(): boolean {
  return Boolean(process.env.INNGEST_EVENT_KEY || process.env.INNGEST_DEV);
}
