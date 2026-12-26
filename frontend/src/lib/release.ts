import faq from './faq.json'

/**
 * Whether the public pages and the support chat call Shopify "Coming soon". Shops can connect now, so it is false.
 * To hide it again, set shopifySoon to true in both faq.json files.
 */
export const SHOPIFY_SOON: boolean = faq.shopifySoon
