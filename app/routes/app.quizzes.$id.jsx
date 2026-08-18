import { useState } from "react";
import { useLoaderData, useFetcher, useNavigate } from "react-router";
import {
  Page,
  Layout,
  Card,
  BlockStack,
  TextField,
  Button,
  Banner,
  Text,
  InlineStack,
  Box,
  Badge,
  Checkbox,
  Divider,
  Select,
} from "@shopify/polaris";
import { DeleteIcon, PlusIcon } from "@shopify/polaris-icons";
import { authenticate } from "../shopify.server";
import prisma from "../db.server";

export const loader = async ({ request, params }) => {
  const { admin, session } = await authenticate.admin(request);
  const shopDomain = session.shop;
  const quizId = params.id;

  const shop = await prisma.shop.upsert({
    where: { domain: shopDomain },
    update: {},
    create: { domain: shopDomain },
  });

  let productsList = [];
  let variantsList = [];
  let collectionsList = [];

  try {
    const pResponse = await admin.graphql(
      `#graphql
      query getShopCatalog {
        products(first: 100) {
          nodes {
            id
            title
            handle
            variants(first: 10) {
              nodes {
                id
                title
                price
              }
            }
          }
        }
        collections(first: 50) {
          nodes {
            id
            title
            handle
          }
        }
      }`
    );
    const pData = await pResponse.json();
    const prods = pData?.data?.products?.nodes || [];
    productsList = prods;
    collectionsList = pData?.data?.collections?.nodes || [];

    prods.forEach((p) => {
      (p.variants?.nodes || []).forEach((v) => {
        variantsList.push({
          id: v.id,
          title: `${p.title} - ${v.title} ($${v.price})`,
        });
      });
    });
  } catch (err) {
    console.error("Failed to fetch catalog:", err);
  }

  if (quizId === "new") {
    return {
      shopId: shop.id,
      productsList,
      variantsList,
      collectionsList,
      quiz: {
        id: "new",
        title: "New Product Recommendation Quiz",
        isActive: true,
        questions: [
          {
            id: `temp_q_1`,
            title: "What is your primary choice?",
            sortOrder: 1,
            answers: [
              {
                id: `temp_a_1`,
                text: "Option 1",
                selectedProductIds: [],
                selectedVariantIds: [],
                selectedCollectionIds: [],
                mappedTags: "",
              },
              {
                id: `temp_a_2`,
                text: "Option 2",
                selectedProductIds: [],
                selectedVariantIds: [],
                selectedCollectionIds: [],
                mappedTags: "",
              },
            ],
          },
        ],
      },
    };
  }

  const existingQuiz = await prisma.quiz.findUnique({
    where: { id: quizId },
    include: {
      questions: {
        orderBy: { sortOrder: "asc" },
        include: {
          answers: {
            orderBy: { sortOrder: "asc" },
            include: { mappedTags: true },
          },
        },
      },
    },
  });

  if (!existingQuiz || existingQuiz.shopId !== shop.id) {
    throw new Response("Quiz Not Found", { status: 404 });
  }

  const formattedQuiz = {
    id: existingQuiz.id,
    title: existingQuiz.title,
    isActive: existingQuiz.isActive,
    questions: existingQuiz.questions.map((q) => ({
      id: q.id,
      title: q.title,
      sortOrder: q.sortOrder,
      answers: q.answers.map((a) => ({
        id: a.id,
        text: a.text,
        selectedProductIds: a.selectedProductIds || [],
        selectedVariantIds: a.selectedVariantIds || [],
        selectedCollectionIds: a.selectedCollectionIds || [],
        mappedTags: a.mappedTags.map((t) => t.tag).join(", "),
      })),
    })),
  };

  return {
    shopId: shop.id,
    productsList,
    variantsList,
    collectionsList,
    quiz: formattedQuiz,
  };
};

export const action = async ({ request, params }) => {
  const { admin, session } = await authenticate.admin(request);
  const formData = await request.formData();
  const payloadJson = formData.get("quizPayload");

  if (!payloadJson) {
    return { error: "Missing payload" };
  }

  const payload = JSON.parse(payloadJson);
  const shop = await prisma.shop.upsert({
    where: { domain: session.shop },
    update: {},
    create: { domain: session.shop },
  });

  if (payload.isActive) {
    await prisma.quiz.updateMany({
      where: { shopId: shop.id },
      data: { isActive: false },
    });
  }

  let targetQuizId = params.id;

  if (params.id === "new") {
    const createdQuiz = await prisma.quiz.create({
      data: {
        shopId: shop.id,
        title: payload.title || "Untitled Quiz",
        isActive: payload.isActive,
        questions: {
          create: payload.questions.map((q, qIdx) => ({
            title: q.title || `Question ${qIdx + 1}`,
            sortOrder: qIdx + 1,
            answers: {
              create: q.answers.map((a, aIdx) => {
                const autoTag = `quiz_auto_${qIdx + 1}_${aIdx + 1}`;
                const rawTags = (a.mappedTags || "")
                  .split(",")
                  .map((t) => t.trim())
                  .filter(Boolean);

                const finalTags = Array.from(new Set([autoTag, ...rawTags]));

                return {
                  text: a.text || `Answer ${aIdx + 1}`,
                  sortOrder: aIdx + 1,
                  selectedProductIds: a.selectedProductIds || [],
                  selectedVariantIds: a.selectedVariantIds || [],
                  selectedCollectionIds: a.selectedCollectionIds || [],
                  mappedTags: {
                    create: finalTags.map((tag) => ({ tag })),
                  },
                };
              }),
            },
          })),
        },
      },
    });
    targetQuizId = createdQuiz.id;
  } else {
    await prisma.question.deleteMany({
      where: { quizId: params.id },
    });

    await prisma.quiz.update({
      where: { id: params.id },
      data: {
        title: payload.title || "Untitled Quiz",
        isActive: payload.isActive,
        questions: {
          create: payload.questions.map((q, qIdx) => ({
            title: q.title || `Question ${qIdx + 1}`,
            sortOrder: qIdx + 1,
            answers: {
              create: q.answers.map((a, aIdx) => {
                const autoTag = `quiz_auto_${qIdx + 1}_${aIdx + 1}`;
                const rawTags = (a.mappedTags || "")
                  .split(",")
                  .map((t) => t.trim())
                  .filter(Boolean);

                const finalTags = Array.from(new Set([autoTag, ...rawTags]));

                return {
                  text: a.text || `Answer ${aIdx + 1}`,
                  sortOrder: aIdx + 1,
                  selectedProductIds: a.selectedProductIds || [],
                  selectedVariantIds: a.selectedVariantIds || [],
                  selectedCollectionIds: a.selectedCollectionIds || [],
                  mappedTags: {
                    create: finalTags.map((tag) => ({ tag })),
                  },
                };
              }),
            },
          })),
        },
      },
    });
  }

  // AUTOMATIC BACKGROUND TAGGING ENGINE FOR PRODUCTS & COLLECTIONS
  for (let qIdx = 0; qIdx < payload.questions.length; qIdx++) {
    const q = payload.questions[qIdx];
    for (let aIdx = 0; aIdx < q.answers.length; aIdx++) {
      const a = q.answers[aIdx];
      const autoTag = `quiz_auto_${qIdx + 1}_${aIdx + 1}`;
      const userTags = (a.mappedTags || "")
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);

      const tagsToApply = Array.from(new Set([autoTag, ...userTags]));

      const selectedProducts = a.selectedProductIds || [];
      for (const prodId of selectedProducts) {
        try {
          await admin.graphql(
            `#graphql
            mutation addTagsToProduct($id: ID!, $tags: [String!]!) {
              tagsAdd(id: $id, tags: $tags) {
                node { id }
                userErrors { field message }
              }
            }`,
            { variables: { id: prodId, tags: tagsToApply } }
          );
        } catch (err) {
          console.error(`Auto-tag product failed for ${prodId}:`, err);
        }
      }

      const selectedCollections = a.selectedCollectionIds || [];
      for (const colId of selectedCollections) {
        try {
          const colRes = await admin.graphql(
            `#graphql
            query getCollectionProducts($id: ID!) {
              collection(id: $id) {
                products(first: 50) {
                  nodes { id }
                }
              }
            }`,
            { variables: { id: colId } }
          );
          const colData = await colRes.json();
          const colProds = colData?.data?.collection?.products?.nodes || [];

          for (const p of colProds) {
            await admin.graphql(
              `#graphql
              mutation addTagsToProduct($id: ID!, $tags: [String!]!) {
                tagsAdd(id: $id, tags: $tags) {
                  node { id }
                  userErrors { field message }
                }
              }`,
              { variables: { id: p.id, tags: tagsToApply } }
            );
          }
        } catch (err) {
          console.error(`Auto-tag collection failed for ${colId}:`, err);
        }
      }
    }
  }

  return { success: true, savedQuizId: targetQuizId };
};

export default function QuizEditor() {
  const { quiz, productsList, variantsList, collectionsList } = useLoaderData();
  const fetcher = useFetcher();
  const navigate = useNavigate();

  const [title, setTitle] = useState(quiz.title);
  const [isActive, setIsActive] = useState(quiz.isActive);
  const [questions, setQuestions] = useState(quiz.questions);

  const isSaving = fetcher.state !== "idle";
  const savedSuccess = fetcher.data?.success;

  const productOptions = [
    { label: "-- Select Product --", value: "" },
    ...productsList.map((p) => ({ label: p.title, value: p.id })),
  ];

  const variantOptions = [
    { label: "-- Select Specific Product Variant --", value: "" },
    ...variantsList.map((v) => ({ label: v.title, value: v.id })),
  ];

  const collectionOptions = [
    { label: "-- Select Collection --", value: "" },
    ...collectionsList.map((c) => ({ label: c.title, value: c.id })),
  ];

  const handleAddQuestion = () => {
    setQuestions([
      ...questions,
      {
        id: `temp_q_${Date.now()}`,
        title: "",
        answers: [
          {
            id: `temp_a_${Date.now()}_1`,
            text: "",
            selectedProductIds: [],
            selectedVariantIds: [],
            selectedCollectionIds: [],
            mappedTags: "",
          },
          {
            id: `temp_a_${Date.now()}_2`,
            text: "",
            selectedProductIds: [],
            selectedVariantIds: [],
            selectedCollectionIds: [],
            mappedTags: "",
          },
        ],
      },
    ]);
  };

  const handleRemoveQuestion = (qIndex) => {
    if (questions.length <= 1) return;
    setQuestions(questions.filter((_, idx) => idx !== qIndex));
  };

  const handleQuestionTitleChange = (qIndex, newTitle) => {
    const updated = [...questions];
    updated[qIndex].title = newTitle;
    setQuestions(updated);
  };

  const handleAddAnswer = (qIndex) => {
    const updated = [...questions];
    updated[qIndex].answers.push({
      id: `temp_a_${Date.now()}`,
      text: "",
      selectedProductIds: [],
      selectedVariantIds: [],
      selectedCollectionIds: [],
      mappedTags: "",
    });
    setQuestions(updated);
  };

  const handleRemoveAnswer = (qIndex, aIndex) => {
    const updated = [...questions];
    if (updated[qIndex].answers.length <= 1) return;
    updated[qIndex].answers = updated[qIndex].answers.filter(
      (_, idx) => idx !== aIndex
    );
    setQuestions(updated);
  };

  const handleAnswerChange = (qIndex, aIndex, field, value) => {
    const updated = [...questions];
    updated[qIndex].answers[aIndex][field] = value;
    setQuestions(updated);
  };

  const handleSelectProduct = (qIndex, aIndex, val) => {
    if (!val) return;
    const updated = [...questions];
    const current = updated[qIndex].answers[aIndex].selectedProductIds || [];
    if (!current.includes(val)) {
      updated[qIndex].answers[aIndex].selectedProductIds = [...current, val];
    }
    setQuestions(updated);
  };

  const handleRemoveProduct = (qIndex, aIndex, prodId) => {
    const updated = [...questions];
    updated[qIndex].answers[aIndex].selectedProductIds = (
      updated[qIndex].answers[aIndex].selectedProductIds || []
    ).filter((id) => id !== prodId);
    setQuestions(updated);
  };

  const handleSelectVariant = (qIndex, aIndex, val) => {
    if (!val) return;
    const updated = [...questions];
    const current = updated[qIndex].answers[aIndex].selectedVariantIds || [];
    if (!current.includes(val)) {
      updated[qIndex].answers[aIndex].selectedVariantIds = [...current, val];
    }
    setQuestions(updated);
  };

  const handleRemoveVariant = (qIndex, aIndex, varId) => {
    const updated = [...questions];
    updated[qIndex].answers[aIndex].selectedVariantIds = (
      updated[qIndex].answers[aIndex].selectedVariantIds || []
    ).filter((id) => id !== varId);
    setQuestions(updated);
  };

  const handleSelectCollection = (qIndex, aIndex, val) => {
    if (!val) return;
    const updated = [...questions];
    const current = updated[qIndex].answers[aIndex].selectedCollectionIds || [];
    if (!current.includes(val)) {
      updated[qIndex].answers[aIndex].selectedCollectionIds = [...current, val];
    }
    setQuestions(updated);
  };

  const handleRemoveCollection = (qIndex, aIndex, colId) => {
    const updated = [...questions];
    updated[qIndex].answers[aIndex].selectedCollectionIds = (
      updated[qIndex].answers[aIndex].selectedCollectionIds || []
    ).filter((id) => id !== colId);
    setQuestions(updated);
  };

  const handleSave = () => {
    const payload = {
      title,
      isActive,
      questions,
    };
    fetcher.submit(
      { quizPayload: JSON.stringify(payload) },
      { method: "post" }
    );
  };

  return (
    <Page
      title={quiz.id === "new" ? "Create Recommendation Quiz" : "Edit Quiz"}
      backAction={{ content: "Quizzes", onAction: () => navigate("/app") }}
      primaryAction={{
        content: "Save Quiz & Auto-Tag",
        onAction: handleSave,
        loading: isSaving,
      }}
    >
      <BlockStack gap="500">
        {savedSuccess && (
          <Banner title="Quiz saved & entity mappings updated successfully!" status="success" />
        )}

        <Layout>
          <Layout.Section>
            <BlockStack gap="400">
              <Card>
                <BlockStack gap="400">
                  <Text variant="headingMd" as="h2">
                    Quiz Information
                  </Text>
                  <TextField
                    label="Quiz Title"
                    value={title}
                    onChange={(val) => setTitle(val)}
                    placeholder="e.g. Personalized Haircare Finder"
                    autoComplete="off"
                  />
                  <Checkbox
                    label="Active Quiz (Shows on Storefront)"
                    checked={isActive}
                    onChange={(val) => setIsActive(val)}
                    helpText="Only one quiz can be active on your storefront at a time."
                  />
                </BlockStack>
              </Card>

              {questions.map((q, qIndex) => (
                <Card key={q.id || qIndex}>
                  <BlockStack gap="400">
                    <InlineStack align="space-between" blockAlign="center">
                      <Text variant="headingSm" as="h3">
                        Question {qIndex + 1}
                      </Text>
                      {questions.length > 1 && (
                        <Button
                          icon={DeleteIcon}
                          tone="critical"
                          variant="plain"
                          onClick={() => handleRemoveQuestion(qIndex)}
                        >
                          Remove Question
                        </Button>
                      )}
                    </InlineStack>

                    <TextField
                      label="Question Title"
                      value={q.title}
                      onChange={(val) => handleQuestionTitleChange(qIndex, val)}
                      placeholder="e.g. What is your primary hair or skin type?"
                      autoComplete="off"
                    />

                    <Divider />

                    <Text variant="bodyMd" fontWeight="bold" as="p">
                      Answer Options & Multi-Entity Mappings:
                    </Text>

                    {q.answers.map((ans, aIndex) => (
                      <Box
                        key={ans.id || aIndex}
                        padding="300"
                        background="bg-surface-secondary"
                        borderRadius="200"
                      >
                        <BlockStack gap="300">
                          <InlineStack align="space-between" blockAlign="center">
                            <Badge tone="info">Option {aIndex + 1}</Badge>
                            {q.answers.length > 1 && (
                              <Button
                                icon={DeleteIcon}
                                tone="critical"
                                variant="plain"
                                onClick={() =>
                                  handleRemoveAnswer(qIndex, aIndex)
                                }
                              >
                                Delete Option
                              </Button>
                            )}
                          </InlineStack>

                          <TextField
                            label="Answer Option Text"
                            value={ans.text}
                            onChange={(val) =>
                              handleAnswerChange(qIndex, aIndex, "text", val)
                            }
                            placeholder="e.g. Fine / Thin Hair"
                            autoComplete="off"
                          />

                          {/* 1. Products Picker */}
                          <BlockStack gap="200">
                            <Select
                              label="📦 Link Specific Product(s):"
                              options={productOptions}
                              onChange={(val) =>
                                handleSelectProduct(qIndex, aIndex, val)
                              }
                              value=""
                            />
                            {(ans.selectedProductIds || []).length > 0 && (
                              <InlineStack gap="200" wrap>
                                {ans.selectedProductIds.map((pId) => {
                                  const prod = productsList.find((p) => p.id === pId);
                                  return (
                                    <Badge key={pId} tone="success">
                                      {prod?.title || pId}{" "}
                                      <span
                                        style={{ cursor: "pointer", marginLeft: "4px" }}
                                        onClick={() =>
                                          handleRemoveProduct(qIndex, aIndex, pId)
                                        }
                                      >
                                        ✕
                                      </span>
                                    </Badge>
                                  );
                                })}
                              </InlineStack>
                            )}
                          </BlockStack>

                          {/* 2. Variants Picker */}
                          <BlockStack gap="200">
                            <Select
                              label="✨ Link Specific Product Variant(s):"
                              options={variantOptions}
                              onChange={(val) =>
                                handleSelectVariant(qIndex, aIndex, val)
                              }
                              value=""
                            />
                            {(ans.selectedVariantIds || []).length > 0 && (
                              <InlineStack gap="200" wrap>
                                {ans.selectedVariantIds.map((vId) => {
                                  const variantObj = variantsList.find((v) => v.id === vId);
                                  return (
                                    <Badge key={vId} tone="info">
                                      {variantObj?.title || vId}{" "}
                                      <span
                                        style={{ cursor: "pointer", marginLeft: "4px" }}
                                        onClick={() =>
                                          handleRemoveVariant(qIndex, aIndex, vId)
                                        }
                                      >
                                        ✕
                                      </span>
                                    </Badge>
                                  );
                                })}
                              </InlineStack>
                            )}
                          </BlockStack>

                          {/* 3. Collections Picker */}
                          <BlockStack gap="200">
                            <Select
                              label="📁 Link Entire Collection(s):"
                              options={collectionOptions}
                              onChange={(val) =>
                                handleSelectCollection(qIndex, aIndex, val)
                              }
                              value=""
                            />
                            {(ans.selectedCollectionIds || []).length > 0 && (
                              <InlineStack gap="200" wrap>
                                {ans.selectedCollectionIds.map((cId) => {
                                  const col = collectionsList.find((c) => c.id === cId);
                                  return (
                                    <Badge key={cId} tone="attention">
                                      {col?.title || cId}{" "}
                                      <span
                                        style={{ cursor: "pointer", marginLeft: "4px" }}
                                        onClick={() =>
                                          handleRemoveCollection(qIndex, aIndex, cId)
                                        }
                                      >
                                        ✕
                                      </span>
                                    </Badge>
                                  );
                                })}
                              </InlineStack>
                            )}
                          </BlockStack>

                          {/* 4. Custom Tags */}
                          <TextField
                            label="🏷️ Link Custom Tag(s) (comma-separated):"
                            value={ans.mappedTags}
                            onChange={(val) =>
                              handleAnswerChange(
                                qIndex,
                                aIndex,
                                "mappedTags",
                                val
                              )
                            }
                            placeholder="e.g. concern:thinning, ingredient:biotin"
                            autoComplete="off"
                          />
                        </BlockStack>
                      </Box>
                    ))}

                    <InlineStack align="start">
                      <Button
                        icon={PlusIcon}
                        variant="tertiary"
                        onClick={() => handleAddAnswer(qIndex)}
                      >
                        Add Answer Option
                      </Button>
                    </InlineStack>
                  </BlockStack>
                </Card>
              ))}

              <InlineStack align="center">
                <Button
                  icon={PlusIcon}
                  variant="primary"
                  size="large"
                  onClick={handleAddQuestion}
                >
                  Add Another Question
                </Button>
              </InlineStack>
            </BlockStack>
          </Layout.Section>

          <Layout.Section variant="oneThird">
            <Card>
              <BlockStack gap="300">
                <Text variant="headingMd" as="h3">
                  🧩 Multi-Entity Aggregation
                </Text>
                <Text variant="bodySm" tone="subdued" as="p">
                  Each answer can link to 4 Shopify data types:
                </Text>
                <Divider />
                <BlockStack gap="100">
                  <Text variant="bodySm" fontWeight="bold" as="p">1. Specific Products</Text>
                  <Text variant="bodySm" as="p">Direct product matches (+2 score points).</Text>
                </BlockStack>
                <BlockStack gap="100">
                  <Text variant="bodySm" fontWeight="bold" as="p">2. Specific Variants</Text>
                  <Text variant="bodySm" as="p">Variant matches (+3 score points & locks exact variant for Cart add).</Text>
                </BlockStack>
                <BlockStack gap="100">
                  <Text variant="bodySm" fontWeight="bold" as="p">3. Entire Collections</Text>
                  <Text variant="bodySm" as="p">Matches all products inside selected collections.</Text>
                </BlockStack>
                <BlockStack gap="100">
                  <Text variant="bodySm" fontWeight="bold" as="p">4. Custom Tags</Text>
                  <Text variant="bodySm" as="p">Matches catalog product tags (+1 score point).</Text>
                </BlockStack>
              </BlockStack>
            </Card>
          </Layout.Section>
        </Layout>
      </BlockStack>
    </Page>
  );
}
