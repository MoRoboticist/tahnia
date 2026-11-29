"use server";

import { after } from "next/server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getContributionByProviderRef } from "@/lib/gift-pot/service";
import { isLocalPath } from "@/lib/providers/mock/payment";
import { sendMockPaymentWebhook } from "@/lib/providers/mock/send-webhook";
import { originFromHeaders } from "@/lib/env";

/** The mock provider's hosted checkout buttons: Pay, Fail or Cancel. */
export async function mockCheckoutAction(formData: FormData) {
  const ref = String(formData.get("ref") ?? "");
  const outcome = String(formData.get("outcome") ?? "");
  const success = String(formData.get("success") ?? "/");
  const cancel = String(formData.get("cancel") ?? "/");
  const contribution = await getContributionByProviderRef(ref);
  if (!contribution || contribution.status !== "pending") redirect(isLocalPath(success) ? success : "/");

  if (outcome === "cancel") redirect(isLocalPath(cancel) ? cancel : "/");

  const origin = originFromHeaders(await headers());
  // Like a real provider, the result arrives later as a webhook (after the redirect).
  after(() =>
    sendMockPaymentWebhook(origin, {
      type: outcome === "pay" ? "payment.succeeded" : "payment.failed",
      providerRef: ref,
      contributionId: contribution.id,
      amountFils: contribution.amountFils,
      feeFils: contribution.feeFils,
    }),
  );
  redirect(isLocalPath(success) ? success : "/");
}
