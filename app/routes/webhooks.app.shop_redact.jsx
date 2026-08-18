import { authenticate } from "../shopify.server";
import prisma from "../db.server";

export const action = async ({ request }) => {
  try {
    const { shop } = await authenticate.webhook(request);
    console.log("[shop/redact] Deleting data for shop:", shop);

    if (shop) {
      await prisma.store.deleteMany({ where: { storeId: shop } });
      await prisma.session.deleteMany({ where: { shop } });
    }

    return new Response("OK", { status: 200 });
  } catch (error) {
    console.error("[shop/redact] Error:", error);
    return new Response("Unauthorized", { status: 401 });
  }
};
