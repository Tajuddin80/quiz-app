import { authenticate } from "../shopify.server";

export const action = async ({ request }) => {
  try {
    const { payload, shop } = await authenticate.webhook(request);
    console.log("[customers/redact] Webhook received for shop:", shop, payload);

    return new Response("OK", { status: 200 });
  } catch (error) {
    console.error("[customers/redact] Error:", error);
    return new Response("Unauthorized", { status: 401 });
  }
};
