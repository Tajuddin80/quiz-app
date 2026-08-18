import { useLoaderData, useFetcher, useNavigate } from "react-router";
import {
  Page,
  Layout,
  Card,
  BlockStack,
  Text,
  Button,
  Banner,
  InlineStack,
  Badge,
  Box,
  Divider,
} from "@shopify/polaris";
import { authenticate } from "../shopify.server";
import { getEmbedStatus } from "../utils/embedStatus.server";
import { getEmbededLink } from "../helper/appembededLink";
import prisma from "../db.server";

export const loader = async ({ request }) => {
  const { admin, session } = await authenticate.admin(request);
  const shopDomain = session.shop;

  const embedData = await getEmbedStatus(admin);
  const embedActive = embedData?.embedStatus || false;
  const themeEditorUrl = getEmbededLink(shopDomain);

  const shop = await prisma.shop.upsert({
    where: { domain: shopDomain },
    update: {},
    create: { domain: shopDomain },
    include: {
      quizzes: {
        orderBy: { updatedAt: "desc" },
        include: {
          questions: {
            include: {
              answers: {
                include: { mappedTags: true },
              },
            },
          },
        },
      },
    },
  });

  return {
    shopDomain,
    embedActive,
    themeEditorUrl,
    quizzes: shop.quizzes || [],
  };
};

export const action = async ({ request }) => {
  const { session } = await authenticate.admin(request);
  const formData = await request.formData();
  const intent = formData.get("intent");

  const shop = await prisma.shop.upsert({
    where: { domain: session.shop },
    update: {},
    create: { domain: session.shop },
  });

  if (intent === "seedDemoQuiz") {
    await prisma.quiz.deleteMany({
      where: { shopId: shop.id },
    });

    await prisma.quiz.create({
      data: {
        shopId: shop.id,
        title: "Personalized Skincare Match Quiz",
        isActive: true,
        questions: {
          create: [
            {
              title: "What is your primary skin type?",
              sortOrder: 1,
              answers: {
                create: [
                  {
                    text: "Oily / Acne Prone",
                    sortOrder: 1,
                    mappedTags: {
                      create: [{ tag: "skin-type:oily" }, { tag: "concern:acne" }],
                    },
                  },
                  {
                    text: "Dry / Sensitive",
                    sortOrder: 2,
                    mappedTags: {
                      create: [{ tag: "skin-type:dry" }, { tag: "concern:redness" }],
                    },
                  },
                  {
                    text: "Combination / Normal",
                    sortOrder: 3,
                    mappedTags: {
                      create: [{ tag: "skin-type:combination" }],
                    },
                  },
                ],
              },
            },
            {
              title: "What skincare goal would you like to achieve?",
              sortOrder: 2,
              answers: {
                create: [
                  {
                    text: "Clear Blemishes & Reduce Oil",
                    sortOrder: 1,
                    mappedTags: {
                      create: [{ tag: "concern:acne" }, { tag: "ingredient:salicylic-acid" }],
                    },
                  },
                  {
                    text: "Deep Hydration & Anti-Aging",
                    sortOrder: 2,
                    mappedTags: {
                      create: [{ tag: "concern:wrinkles" }, { tag: "ingredient:hyaluronic-acid" }],
                    },
                  },
                  {
                    text: "Brighten Skin & Even Tone",
                    sortOrder: 3,
                    mappedTags: {
                      create: [{ tag: "concern:dullness" }, { tag: "ingredient:vitamin-c" }],
                    },
                  },
                ],
              },
            },
          ],
        },
      },
    });
  } else if (intent === "toggleQuizStatus") {
    const quizId = formData.get("quizId");
    if (quizId) {
      await prisma.quiz.updateMany({
        where: { shopId: shop.id },
        data: { isActive: false },
      });
      await prisma.quiz.update({
        where: { id: quizId },
        data: { isActive: true },
      });
    }
  } else if (intent === "deleteQuiz") {
    const quizId = formData.get("quizId");
    if (quizId) {
      await prisma.quiz.delete({ where: { id: quizId } });
    }
  }

  return { success: true };
};

export default function Index() {
  const { shopDomain, embedActive, themeEditorUrl, quizzes } = useLoaderData();
  const fetcher = useFetcher();
  const navigate = useNavigate();

  const isSubmitting = fetcher.state !== "idle";

  return (
    <Page
      title="Product Recommendation Quizzes"
      primaryAction={{
        content: "Create New Quiz",
        onAction: () => navigate("/app/quizzes/new"),
      }}
    >
      <BlockStack gap="500">
        {!embedActive && (
          <Banner
            title="Theme App Embed is not enabled"
            status="warning"
            action={{
              content: "Enable in Theme Editor",
              url: themeEditorUrl,
              external: true,
            }}
          >
            <p>
              To display your Product Recommendation Quiz on your storefront, please enable
              the App Embed in your Shopify Theme Editor.
            </p>
          </Banner>
        )}

        <Layout>
          <Layout.Section>
            <BlockStack gap="400">
              {quizzes.length > 0 ? (
                quizzes.map((quiz) => (
                  <Card key={quiz.id}>
                    <BlockStack gap="400">
                      <InlineStack align="space-between" blockAlign="center">
                        <BlockStack gap="100">
                          <Text variant="headingMd" as="h2">
                            {quiz.title}
                          </Text>
                          <Text variant="bodySm" tone="subdued" as="p">
                            {quiz.questions?.length || 0} Questions • Created {new Date(quiz.createdAt).toLocaleDateString()}
                          </Text>
                        </BlockStack>
                        <Badge tone={quiz.isActive ? "success" : "attention"}>
                          {quiz.isActive ? "Active on Storefront" : "Inactive"}
                        </Badge>
                      </InlineStack>

                      <Box padding="300" background="bg-surface-secondary" borderRadius="200">
                        <BlockStack gap="200">
                          {quiz.questions?.map((q, idx) => (
                            <Text key={q.id} variant="bodySm" as="p">
                              <strong>Q{idx + 1}:</strong> {q.title} ({q.answers?.length || 0} Options)
                            </Text>
                          ))}
                        </BlockStack>
                      </Box>

                      <InlineStack gap="300">
                        <Button variant="primary" onClick={() => navigate(`/app/quizzes/${quiz.id}`)}>
                          Edit Quiz & Questions
                        </Button>

                        {!quiz.isActive && (
                          <fetcher.Form method="post">
                            <input type="hidden" name="intent" value="toggleQuizStatus" />
                            <input type="hidden" name="quizId" value={quiz.id} />
                            <Button submit loading={isSubmitting}>
                              Set as Active Storefront Quiz
                            </Button>
                          </fetcher.Form>
                        )}

                        <fetcher.Form method="post">
                          <input type="hidden" name="intent" value="deleteQuiz" />
                          <input type="hidden" name="quizId" value={quiz.id} />
                          <Button submit tone="critical" variant="plain" loading={isSubmitting}>
                            Delete
                          </Button>
                        </fetcher.Form>
                      </InlineStack>
                    </BlockStack>
                  </Card>
                ))
              ) : (
                <Card>
                  <BlockStack gap="400" align="center">
                    <Text variant="headingMd" as="h2">
                      No Quizzes Found
                    </Text>
                    <Text variant="bodyMd" as="p">
                      Get started by creating your first product recommendation quiz or seed our starter demo quiz!
                    </Text>
                    <InlineStack gap="300">
                      <Button variant="primary" onClick={() => navigate("/app/quizzes/new")}>
                        Create New Quiz
                      </Button>
                      <fetcher.Form method="post">
                        <input type="hidden" name="intent" value="seedDemoQuiz" />
                        <Button submit loading={isSubmitting}>
                          Seed Starter Demo Quiz
                        </Button>
                      </fetcher.Form>
                    </InlineStack>
                  </BlockStack>
                </Card>
              )}
            </BlockStack>
          </Layout.Section>

          <Layout.Section variant="oneThird">
            <Card>
              <BlockStack gap="300">
                <Text variant="headingMd" as="h3">
                  How Product Quizzes Work
                </Text>
                <Text variant="bodySm" tone="subdued" as="p">
                  Create questions and map each answer to products, variants, collections, or tags in your store.
                </Text>
                <Divider />
                <BlockStack gap="100">
                  <Text variant="bodySm" fontWeight="bold" as="p">1. Create Quiz Questions:</Text>
                  <Text variant="bodySm" as="p">Add custom questions and answer options.</Text>
                </BlockStack>
                <BlockStack gap="100">
                  <Text variant="bodySm" fontWeight="bold" as="p">2. Map Items to Answers:</Text>
                  <Text variant="bodySm" as="p">Pick products, variants, collections, or custom tags.</Text>
                </BlockStack>
                <BlockStack gap="100">
                  <Text variant="bodySm" fontWeight="bold" as="p">3. Storefront Recommendations:</Text>
                  <Text variant="bodySm" as="p">App Proxy scores matching products and displays top matches!</Text>
                </BlockStack>
              </BlockStack>
            </Card>
          </Layout.Section>
        </Layout>
      </BlockStack>
    </Page>
  );
}
