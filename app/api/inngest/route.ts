import { serve } from "inngest/next";
import { inngest } from "@/lib/jobs/inngest";
import { functions } from "@/lib/jobs/functions";

// Inngest calls this endpoint to run the board's scheduled steps (signed with INNGEST_SIGNING_KEY).
export const { GET, POST, PUT } = serve({ client: inngest, functions });
