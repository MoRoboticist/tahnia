import type { EmailProvider } from "../email";
import { NotImplementedYetError } from "./not-yet";

/**
 * Mock email provider, used when RESEND_API_KEY is not set. In M1 it will log
 * and keep sent emails so tests and the dev outbox can read them.
 */
export class MockEmailProvider implements EmailProvider {
  async send(): Promise<{ id: string }> {
    throw new NotImplementedYetError("MockEmailProvider.send", "M1");
  }
}
