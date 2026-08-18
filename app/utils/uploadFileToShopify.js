export const uploadFileToShopify = async (admin, file) => {
    if (!file || typeof file.arrayBuffer !== "function") {
      return { success: false, error: "No file received." };
    }

    const stagedUploadsResponse = await admin.graphql(
      `#graphql
      mutation stagedUploadsCreate($input: [StagedUploadInput!]!) {
        stagedUploadsCreate(input: $input) {
          stagedTargets {
            url
            resourceUrl
            parameters {
              name
              value
            }
          }
          userErrors {
            field
            message
          }
        }
      }`,
      {
        variables: {
          input: [
            {
              filename: file.name,
              mimeType: file.type || "image/jpeg",
              httpMethod: "POST",
              fileSize: String(file.size || 0),
              resource: "IMAGE",
            },
          ],
        },
      },
    );

    const stagedUploadsJson = await stagedUploadsResponse.json();
    const stagedUserErrors =
      stagedUploadsJson?.data?.stagedUploadsCreate?.userErrors || [];
    if (stagedUserErrors.length > 0) {
      return {
        success: false,
        error: stagedUserErrors[0]?.message || "Failed to create staged upload.",
      };
    }

    const stagedTarget =
      stagedUploadsJson?.data?.stagedUploadsCreate?.stagedTargets?.[0];
    if (!stagedTarget?.url || !stagedTarget?.resourceUrl) {
      return { success: false, error: "Invalid staged upload target." };
    }

    const uploadFormData = new FormData();
    for (const param of stagedTarget.parameters || []) {
      uploadFormData.append(param.name, param.value);
    }
    uploadFormData.append("file", file, file.name);

    const uploadResponse = await fetch(stagedTarget.url, {
      method: "POST",
      body: uploadFormData,
    });
    if (!uploadResponse.ok) {
      return {
        success: false,
        error: "Failed to upload file to staged target.",
      };
    }

    const fileCreateResponse = await admin.graphql(
      `#graphql
      mutation fileCreate($files: [FileCreateInput!]!) {
        fileCreate(files: $files) {
          files {
            id
            fileStatus
            ... on MediaImage {
              image {
                url
              }
            }
            ... on GenericFile {
              url
            }
          }
          userErrors {
            field
            message
          }
        }
      }`,
      {
        variables: {
          files: [
            {
              alt: file.name,
              contentType: "IMAGE",
              originalSource: stagedTarget.resourceUrl,
              filename: file.name,
            },
          ],
        },
      },
    );

    const fileCreateJson = await fileCreateResponse.json();
    const fileCreateUserErrors = fileCreateJson?.data?.fileCreate?.userErrors || [];
    if (fileCreateUserErrors.length > 0) {
      return {
        success: false,
        error: fileCreateUserErrors[0]?.message || "Failed to create Shopify file.",
      };
    }

    const createdFile = fileCreateJson?.data?.fileCreate?.files?.[0];
    let uploadedUrl = createdFile?.image?.url || createdFile?.url || null;

    if (!uploadedUrl && createdFile?.id) {
      const wait = (ms) =>
        new Promise((resolve) => {
          setTimeout(resolve, ms);
        });

      for (let attempt = 0; attempt < 6 && !uploadedUrl; attempt += 1) {
        if (attempt > 0) {
          await wait(800);
        }

        const fileNodeResponse = await admin.graphql(
          `#graphql
          query fileNode($id: ID!) {
            node(id: $id) {
              ... on MediaImage {
                image {
                  url
                }
              }
              ... on GenericFile {
                url
              }
            }
          }`,
          {
            variables: { id: createdFile.id },
          },
        );

        const fileNodeJson = await fileNodeResponse.json();
        uploadedUrl =
          fileNodeJson?.data?.node?.image?.url ||
          fileNodeJson?.data?.node?.url ||
          null;
      }
    }

    if (!uploadedUrl) {
      return {
        success: false,
        error:
          "File uploaded but Shopify is still processing it. Please try again in a few seconds.",
      };
    }

    return {
      success: true,
      url: uploadedUrl,
      fileId: createdFile?.id || null,
    };
  };