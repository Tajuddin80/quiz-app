export function getEmbededLink(link) {
    return `https://${link}/admin/themes/current/editor?context=apps&template=index&activateAppId=${process.env.SHOPIFY_API_KEY}/app-embed`;
}   

