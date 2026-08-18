export async function getEmbedStatus(admin) {
  const themeResponse = await admin.graphql(
    `#graphql
    query getThemes {
      themes(first: 10, roles: [MAIN]) {
        nodes {
          id
          name
          role
        }
      }
    }`
  );

  const themeData = await themeResponse.json();
  const mainTheme = themeData?.data?.themes?.nodes?.[0];
  const themeId = mainTheme?.id;

  if (!themeId) {
    return {
      embedStatus: false,
      statusText: "No Main Theme",
      themeId: null,
      themeName: null,
      enabledEmbeds: [],
      matchedBlocks: [],
    };
  }

  const fileResponse = await admin.graphql(
    `#graphql
    query getThemeFile($themeId: ID!) {
      theme(id: $themeId) {
        files(filenames: ["config/settings_data.json"]) {
          nodes {
            body {
              ... on OnlineStoreThemeFileBodyText {
                content
              }
            }
          }
        }
      }
    }`,
    { variables: { themeId } }
  );

  const fileData = await fileResponse.json();
  const rawContent =
    fileData?.data?.theme?.files?.nodes?.[0]?.body?.content || "";

  let enabledEmbeds = [];
  let matchedBlocks = [];
  let embedStatus = false;

  if (rawContent) {
    try {
      const cleanJson = rawContent.replace(
        /\/\*[\s\S]*?\*\/|(^|[^:\\])\/\/.*$/gm,
        "$1"
      );

      const settings = JSON.parse(cleanJson);

      enabledEmbeds = settings?.current?.enabled_app_embeds || [];
      const blocks = settings?.current?.blocks || {};

      matchedBlocks = Object.entries(blocks)
        .filter(([, block]) => {
          const type = String(block?.type || "").toLowerCase();
          return type.includes("quiz") || type.includes("recommendation");
        })
        .map(([id, block]) => ({
          id,
          type: block?.type || "",
          disabled: block?.disabled === true,
        }));

      const enabledFromEmbeds = enabledEmbeds.some((embed) => {
        const lower = String(embed).toLowerCase();
        return lower.includes("recommendation-quiz") || lower.includes("quiz");
      });

      const enabledFromBlocks = matchedBlocks.some(
        (block) => block.disabled !== true
      );

      embedStatus = enabledFromEmbeds || enabledFromBlocks;
    } catch (error) {
      console.error("settings_data.json parse failed:", error);
    }
  }

  return {
    embedStatus,
  };
}
