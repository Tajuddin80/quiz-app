import { authenticate } from "../shopify.server";
import prisma from "../db.server";

export const action = async ({ request }) => {
  try {
    const { shop, session } = await authenticate.webhook(request);
    console.log("[app/uninstalled] App uninstalled for shop:", shop);

    if (session) {
      await prisma.session.deleteMany({ where: { shop } });
    }

    return new Response("OK", { status: 200 });
  } catch (error) {
    console.error("[app/uninstalled] Error:", error);
    return new Response("Unauthorized", { status: 401 });
  }
};
