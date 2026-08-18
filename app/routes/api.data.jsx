import crypto from "crypto";
import prisma from "../db.server";
import { authenticate, unauthenticated } from "../shopify.server";

const jsonResponse = (payload, status = 200) =>
  new Response(JSON.stringify(payload), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Access-Control-Allow-Origin": "*",
    },
  });

const parseNumericGid = (gid) => {
  if (!gid) return "";
  const parts = String(gid).split("/");
  return parts[parts.length - 1];
};

export const loader = async ({ request }) => {
  const url = new URL(request.url);
  let shopDomain = url.searchParams.get("shop");

  if (!shopDomain) {
    const referer = request.headers.get("referer");
    if (referer) {
      try {
        const refUrl = new URL(referer);
        shopDomain = refUrl.hostname;
      } catch {}
    }
  }

  if (!shopDomain) {
    const firstShop = await prisma.shop.findFirst();
    shopDomain = firstShop?.domain || "";
  }

  if (!shopDomain) {
    return jsonResponse({ error: "Shop parameter missing" }, 400);
  }

  try {
    const shop = await prisma.shop.upsert({
      where: { domain: shopDomain },
      update: {},
      create: { domain: shopDomain },
    });

    let quiz = await prisma.quiz.findFirst({
      where: {
        shopId: shop.id,
        isActive: true,
      },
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

    if (!quiz) {
      quiz = await prisma.quiz.findFirst({
        where: { shopId: shop.id },
        orderBy: { updatedAt: "desc" },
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
    }

    if (!quiz) {
      return jsonResponse({
        enabled: false,
        message: "No quiz found for this store.",
      });
    }

    return jsonResponse({
      enabled: true,
      quizId: quiz.id,
      title: quiz.title,
      questions: quiz.questions.map((q) => ({
        id: q.id,
        title: q.title,
        answers: q.answers.map((a) => ({
          id: a.id,
          text: a.text,
        })),
      })),
    });
  } catch (error) {
    console.error("[Quiz App Proxy Loader Error]:", error);
    return jsonResponse({ error: "Internal Server Error" }, 500);
  }
};

export const action = async ({ request }) => {
  try {
    let shopDomain = "";
    let adminGraphql = null;

    try {
      const { admin, session } = await authenticate.public.appProxy(request);
      if (session?.shop) shopDomain = session.shop;
      if (admin) adminGraphql = admin.graphql;
    } catch {
      const url = new URL(request.url);
      shopDomain = url.searchParams.get("shop") || "";
    }

    if (!shopDomain) {
      const url = new URL(request.url);
      shopDomain = url.searchParams.get("shop") || "";
    }

    if (!shopDomain) {
      const firstShop = await prisma.shop.findFirst();
      shopDomain = firstShop?.domain || "";
    }

    const body = await request.json();
    const { quizId, answerIds } = body;

    if (!answerIds || !Array.isArray(answerIds) || answerIds.length === 0) {
      return jsonResponse({ error: "No answers provided" }, 400);
    }

    const selectedAnswerRecords = await prisma.answer.findMany({
      where: {
        id: { in: answerIds },
      },
      include: {
        mappedTags: true,
      },
    });

    const aggregatedProducts = new Set();
    const aggregatedVariants = new Set();
    const aggregatedCollections = new Set();
    const aggregatedTags = new Set();

    selectedAnswerRecords.forEach((ans) => {
      (ans.selectedProductIds || []).forEach((p) => aggregatedProducts.add(p));
      (ans.selectedVariantIds || []).forEach((v) => aggregatedVariants.add(v));
      (ans.selectedCollectionIds || []).forEach((c) => aggregatedCollections.add(c));
      (ans.mappedTags || []).forEach((t) => aggregatedTags.add(t.tag.trim()));
    });

    const userProductIds = Array.from(aggregatedProducts);
    const userVariantIds = Array.from(aggregatedVariants);
    const userCollectionIds = Array.from(aggregatedCollections);
    const userTags = Array.from(aggregatedTags);

    if (!adminGraphql && shopDomain) {
      const unauth = await unauthenticated.admin(shopDomain);
      adminGraphql = unauth.admin.graphql;
    }

    let candidateProducts = [];

    if (adminGraphql) {
      const searchTerms = [];

      userProductIds.forEach((pGid) => {
        const numId = parseNumericGid(pGid);
        if (numId) searchTerms.push(`id:${numId}`);
      });

      userTags.forEach((tag) => {
        searchTerms.push(`tag:"${tag}"`);
      });

      const searchQuery = searchTerms.length > 0 ? searchTerms.join(" OR ") : null;

      const graphqlResponse = await adminGraphql(
        `#graphql
        query getCandidateProducts($query: String) {
          products(first: 50, query: $query) {
            nodes {
              id
              title
              handle
              tags
              featuredImage {
                url
                altText
              }
              variants(first: 10) {
                nodes {
                  id
                  title
                  price
                  availableForSale
                }
              }
            }
          }
        }`,
        {
          variables: { query: searchQuery },
        }
      );

      const graphqlData = await graphqlResponse.json();
      candidateProducts = graphqlData?.data?.products?.nodes || [];
    }

    const userTagsLower = userTags.map((t) => t.toLowerCase());

    const scoredProducts = candidateProducts.map((product) => {
      let score = 0;
      const matchingReasons = [];
      let selectedVariant = product.variants?.nodes?.[0] || null;

      if (userProductIds.includes(product.id)) {
        score += 2;
        matchingReasons.push("Direct Product Match");
      }

      const matchingVariant = product.variants?.nodes?.find((v) =>
        userVariantIds.includes(v.id)
      );
      if (matchingVariant) {
        score += 3;
        selectedVariant = matchingVariant;
        matchingReasons.push(`Variant Match: ${matchingVariant.title}`);
      }

      const pTagsLower = (product.tags || []).map((t) => t.toLowerCase());
      pTagsLower.forEach((pTag) => {
        if (userTagsLower.includes(pTag)) {
          score += 1;
          matchingReasons.push(`Tag: ${pTag}`);
        }
      });

      const variantGid = selectedVariant?.id || "";

      return {
        id: product.id,
        title: product.title,
        handle: product.handle,
        variantId: variantGid,
        numericVariantId: parseNumericGid(variantGid),
        variantTitle: selectedVariant?.title || "",
        price: selectedVariant?.price || "0.00",
        availableForSale: selectedVariant?.availableForSale ?? true,
        imageUrl: product.featuredImage?.url || "",
        imageAlt: product.featuredImage?.altText || product.title,
        score,
        matchingReasons,
      };
    });

    scoredProducts.sort((a, b) => b.score - a.score);

    const top3 = scoredProducts.slice(0, 3);
    const responseId = crypto.randomUUID();

    return jsonResponse({
      success: true,
      quizId: quizId || "",
      responseId,
      aggregatedEntities: {
        productCount: userProductIds.length,
        variantCount: userVariantIds.length,
        collectionCount: userCollectionIds.length,
        tags: userTags,
      },
      recommendations: top3,
    });
  } catch (error) {
    console.error("[Quiz App Proxy Action Error]:", error);
    return jsonResponse({ error: "Failed to process quiz recommendations" }, 500);
  }
};
