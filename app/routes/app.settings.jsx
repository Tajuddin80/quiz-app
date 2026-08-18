import { useState } from "react";
import { useLoaderData, useFetcher } from "react-router";
import {
  Page,
  Layout,
  Card,
  BlockStack,
  TextField,
  Button,
  Banner,
  Text,
} from "@shopify/polaris";
import { authenticate } from "../shopify.server";
import prisma from "../db.server";

export const loader = async ({ request }) => {
  const { session } = await authenticate.admin(request);
  const shop = session.shop;

  let store = await prisma.store.findUnique({
    where: { storeId: shop },
    include: { settings: true },
  });

  if (!store?.settings) {
    store = await prisma.store.create({
      data: {
        storeId: shop,
        settings: {
          create: {
            isAppEnabled: true,
            customMessage: "Hello from App Skeleton!",
          },
        },
      },
      include: { settings: true },
    });
  }

  return { settings: store.settings };
};

export const action = async ({ request }) => {
  const { session } = await authenticate.admin(request);
  const formData = await request.formData();
  const customMessage = formData.get("customMessage");

  const store = await prisma.store.findUnique({
    where: { storeId: session.shop },
    include: { settings: true },
  });

  if (store?.settings) {
    await prisma.appSettings.update({
      where: { id: store.settings.id },
      data: { customMessage },
    });
  }

  return { success: true };
};

export default function Settings() {
  const { settings } = useLoaderData();
  const fetcher = useFetcher();
  const [customMessage, setCustomMessage] = useState(
    settings.customMessage || "Hello from App Skeleton!"
  );

  const isSaving = fetcher.state !== "idle";
  const showSavedBanner = fetcher.data?.success;

  return (
    <Page title="App Settings">
      <BlockStack gap="500">
        {showSavedBanner && (
          <Banner title="Settings saved successfully" status="success" />
        )}

        <Layout>
          <Layout.Section>
            <Card>
              <fetcher.Form method="post">
                <BlockStack gap="400">
                  <Text variant="headingMd" as="h2">
                    Storefront Configuration
                  </Text>

                  <TextField
                    label="Storefront Custom Message"
                    name="customMessage"
                    value={customMessage}
                    onChange={(val) => setCustomMessage(val)}
                    helpText="This message will be served via App Proxy to your storefront Theme App Embed script."
                    autoComplete="off"
                  />

                  <Button submit variant="primary" loading={isSaving}>
                    Save Settings
                  </Button>
                </BlockStack>
              </fetcher.Form>
            </Card>
          </Layout.Section>
        </Layout>
      </BlockStack>
    </Page>
  );
}
