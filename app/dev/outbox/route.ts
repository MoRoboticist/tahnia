import { NextResponse } from "next/server";
import { testAuthEnabled } from "@/lib/auth/test-auth";
import { outbox } from "@/lib/providers/mock/email";

/** Test outbox (development and E2E only): the emails the mock provider "sent". */
export async function GET() {
  if (process.env.NODE_ENV !== "development" && !testAuthEnabled()) {
    return new NextResponse("Not found", { status: 404 });
  }
  return NextResponse.json(outbox());
}
