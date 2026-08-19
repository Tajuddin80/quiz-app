import crypto from "crypto";
import prisma from "../db.server";
import { authenticate } from "../shopify.server";

const jsonResponse = (payload, status = 200) =>
  new Response(JSON.stringify(payload), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization, x-shopify-shop-domain",
    },
  });

const parseNumericGid = (gid) => {
  if (!gid) return "";
  const parts = String(gid).split("/");
  return parts[parts.length - 1];
};

const sanitizeTag = (tag) => String(tag || "").replace(/["\\]/g, "").trim();

export const loader = async ({ request }) => {
  if (request.method === "OPTIONS") {
    return jsonResponse({ ok: true }, 200);
  }

  const url = new URL(request.url);
  let shopDomain = url.searchParams.get("shop") || request.headers.get("x-shopify-shop-domain") || "";

  if (!shopDomain) {
    try {
      const { session } = await authenticate.public.appProxy(request);
      if (session?.shop) shopDomain = session.shop;
    } catch {}
  }

  if (!shopDomain) {
    const referer = request.headers.get("referer");
    if (referer) {
      try {
        const refUrl = new URL(referer);
        if (refUrl.hostname.includes("myshopify.com")) {
          shopDomain = refUrl.hostname;
        }
      } catch {}
    }
  }

  let shop = null;
  if (shopDomain) {
    shop = await prisma.shop.findFirst({ where: { domain: shopDomain } });
  }

  if (!shop) {
    shop = await prisma.shop.findFirst();
  }

  if (!shop) {
    return jsonResponse({ enabled: false, message: "No active shop found" }, 404);
  }

  try {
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
      quiz = await prisma.quiz.findFirst({
        where: { isActive: true },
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

    if (!quiz || !quiz.questions || quiz.questions.length === 0) {
      return jsonResponse({
        enabled: false,
        message: "No active quiz questions found.",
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
  if (request.method === "OPTIONS") {
    return jsonResponse({ ok: true }, 200);
  }

  try {
    let shopDomain = request.headers.get("x-shopify-shop-domain") || "";
    let accessToken = "";

    try {
      const { session } = await authenticate.public.appProxy(request);
      if (session?.shop) shopDomain = session.shop;
      if (session?.accessToken) accessToken = session.accessToken;
    } catch {
      const url = new URL(request.url);
      if (!shopDomain) shopDomain = url.searchParams.get("shop") || "";
    }

    if (!shopDomain) {
      const firstShop = await prisma.shop.findFirst();
      shopDomain = firstShop?.domain || "";
    }

    if (!accessToken && shopDomain) {
      const sessionRec = await prisma.session.findFirst({
        where: { shop: shopDomain, isOnline: false },
      });
      accessToken = sessionRec?.accessToken || "";
    }

    if (!accessToken) {
      const firstSession = await prisma.session.findFirst({
        where: { isOnline: false },
      });
      accessToken = firstSession?.accessToken || "";
      if (firstSession?.shop) shopDomain = firstSession.shop;
    }

    const body = await request.json().catch(() => ({}));
    const { quizId, answerIds: rawAnswerIds } = body;

    if (!rawAnswerIds || !Array.isArray(rawAnswerIds) || rawAnswerIds.length === 0) {
      return jsonResponse({ error: "No answers provided" }, 400);
    }

    // Security: sanitize and restrict answerIds array
    const answerIds = rawAnswerIds
      .filter((id) => typeof id === "string" && id.trim().length > 0)
      .slice(0, 50);

    if (answerIds.length === 0) {
      return jsonResponse({ error: "Invalid answers payload" }, 400);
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
      (ans.mappedTags || []).forEach((t) => {
        const clean = sanitizeTag(t.tag);
        if (clean) aggregatedTags.add(clean);
      });
    });

    const userProductIds = Array.from(aggregatedProducts);
    const userVariantIds = Array.from(aggregatedVariants);
    const userCollectionIds = Array.from(aggregatedCollections);
    const userTags = Array.from(aggregatedTags);

    let candidateProducts = [];

    const executeAdminGraphql = async (query, variables = {}) => {
      const res = await fetch(`https://${shopDomain}/admin/api/2024-04/graphql.json`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Shopify-Access-Token": accessToken,
        },
        body: JSON.stringify({ query, variables }),
      });
      return await res.json();
    };

    if (accessToken && shopDomain) {
      const productMap = new Map();
      const collectionProductSet = new Set();

      const targetEntityIds = Array.from(new Set([...userProductIds, ...userVariantIds, ...userCollectionIds]));

      if (targetEntityIds.length > 0) {
        try {
          const directData = await executeAdminGraphql(
            `query getEntitiesByIds($ids: [ID!]!) {
              nodes(ids: $ids) {
                ... on Product {
                  id
                  title
                  handle
                  tags
                  featuredImage {
                    url
                    altText
                  }
                  images(first: 1) {
                    nodes {
                      url
                      altText
                    }
                  }
                  variants(first: 20) {
                    nodes {
                      id
                      title
                      price
                      availableForSale
                    }
                  }
                }
                ... on ProductVariant {
                  id
                  title
                  price
                  availableForSale
                  product {
                    id
                    title
                    handle
                    tags
                    featuredImage {
                      url
                      altText
                    }
                    images(first: 1) {
                      nodes {
                        url
                        altText
                      }
                    }
                    variants(first: 20) {
                      nodes {
                        id
                        title
                        price
                        availableForSale
                      }
                    }
                  }
                }
                ... on Collection {
                  id
                  title
                  products(first: 20) {
                    nodes {
                      id
                      title
                      handle
                      tags
                      featuredImage {
                        url
                        altText
                      }
                      images(first: 1) {
                        nodes {
                          url
                          altText
                        }
                      }
                      variants(first: 20) {
                        nodes {
                          id
                          title
                          price
                          availableForSale
                        }
                      }
                    }
                  }
                }
              }
            }`,
            { ids: targetEntityIds }
          );

          const directNodes = directData?.data?.nodes || [];
          directNodes.forEach((node) => {
            if (!node) return;
            if (node.id && node.title && node.variants) {
              // Direct Product node
              productMap.set(node.id, node);
            } else if (node.product && node.product.id) {
              // ProductVariant node -> extract parent Product
              productMap.set(node.product.id, node.product);
            } else if (node.products && Array.isArray(node.products.nodes)) {
              // Collection node -> extract all Products in Collection
              node.products.nodes.forEach((prod) => {
                if (prod && prod.id) {
                  productMap.set(prod.id, prod);
                  collectionProductSet.add(prod.id);
                }
              });
            }
          });
        } catch (e) {
          console.error("Direct entity query error:", e);
        }
      }

      if (userTags.length > 0) {
        try {
          const tagSearchQuery = userTags.map((t) => `tag:"${t}"`).join(" OR ");
          const tagData = await executeAdminGraphql(
            `query getProductsByTag($query: String!) {
              products(first: 20, query: $query) {
                nodes {
                  id
                  title
                  handle
                  tags
                  featuredImage {
                    url
                    altText
                  }
                  images(first: 1) {
                    nodes {
                      url
                      altText
                    }
                  }
                  variants(first: 20) {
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
            { query: tagSearchQuery }
          );

          const tagNodes = tagData?.data?.products?.nodes || [];
          tagNodes.forEach((node) => {
            if (node && node.id && !productMap.has(node.id)) {
              productMap.set(node.id, node);
            }
          });
        } catch (e) {
          console.error("Tag product query error:", e);
        }
      }

      if (productMap.size === 0) {
        try {
          const fallbackData = await executeAdminGraphql(
            `query getStoreProducts {
              products(first: 6, query: "status:active") {
                nodes {
                  id
                  title
                  handle
                  tags
                  featuredImage {
                    url
                    altText
                  }
                  images(first: 1) {
                    nodes {
                      url
                      altText
                    }
                  }
                  variants(first: 20) {
                    nodes {
                      id
                      title
                      price
                      availableForSale
                    }
                  }
                }
              }
            }`
          );
          const fallbackNodes = fallbackData?.data?.products?.nodes || [];
          fallbackNodes.forEach((node) => {
            if (node && node.id) {
              productMap.set(node.id, node);
            }
          });
        } catch (e) {
          console.error("Fallback product query error:", e);
        }
      }

      candidateProducts = Array.from(productMap.values());
    }

    const userTagsLower = userTags.map((t) => t.toLowerCase());

    const scoredProducts = candidateProducts
      .map((product) => {
        let score = 0;
        const matchingReasons = [];

        const allVariants = (product.variants?.nodes || []).map((v) => ({
          id: v.id,
          numericId: parseNumericGid(v.id),
          title: v.title,
          price: v.price || "0.00",
          availableForSale: v.availableForSale ?? true,
        })).filter((v) => Boolean(v.numericId));

        if (allVariants.length === 0) {
          return null;
        }

        // Prefer variants available for sale; if none, fall back to first variant
        const availableVariants = allVariants.filter((v) => v.availableForSale !== false);
        const formattedVariants = availableVariants.length > 0 ? availableVariants : allVariants;

        if (userProductIds.includes(product.id)) {
          score += 3;
          matchingReasons.push("Direct Product Match");
        }

        const matchingVariantNode = product.variants?.nodes?.find((v) =>
          userVariantIds.includes(v.id)
        );
        const matchingFormattedVariant = matchingVariantNode
          ? formattedVariants.find((v) => v.id === matchingVariantNode.id) || allVariants.find((v) => v.id === matchingVariantNode.id)
          : null;

        if (matchingFormattedVariant) {
          score += 4;
          matchingReasons.push(`Variant Match: ${matchingFormattedVariant.title}`);
        }

        if (collectionProductSet.has(product.id)) {
          score += 2;
          matchingReasons.push("Collection Match");
        }

        const pTagsLower = (product.tags || []).map((t) => t.toLowerCase());
        pTagsLower.forEach((pTag) => {
          if (userTagsLower.includes(pTag)) {
            score += 1;
            matchingReasons.push(`Tag: ${pTag}`);
          }
        });

        const defaultVariant = matchingFormattedVariant || formattedVariants[0] || allVariants[0];
        const mainImage = product.featuredImage || product.images?.nodes?.[0] || null;

        return {
          id: product.id,
          title: product.title,
          handle: product.handle,
          variantId: defaultVariant.id,
          numericVariantId: defaultVariant.numericId,
          variantTitle: defaultVariant.title || "",
          price: defaultVariant.price || "0.00",
          availableForSale: defaultVariant.availableForSale,
          imageUrl: mainImage?.url || "",
          imageAlt: mainImage?.altText || product.title,
          score: score || 1,
          matchingReasons,
          variants: formattedVariants,
        };
      })
      .filter((p) => p !== null && Boolean(p.numericVariantId));

    scoredProducts.sort((a, b) => b.score - a.score);

    const top6 = scoredProducts.slice(0, 6);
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
      recommendations: top6,
    });
  } catch (error) {
    console.error("[Quiz App Proxy Action Error]:", error);
    return jsonResponse({ error: "Failed to process quiz recommendations" }, 500);
  }
};
