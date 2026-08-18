import { redirect } from "react-router";
import { authenticate } from "../../shopify.server";

export const loader = async ({ request }) => {
  const url = new URL(request.url);

  if (url.searchParams.get("shop")) {
    await authenticate.admin(request);
    return redirect(`/app?${url.searchParams.toString()}`);
  }

  return redirect("/app");
};

export default function Index() {
  return null;
}
