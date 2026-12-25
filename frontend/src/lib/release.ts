import faq from './faq.json'

/**
 * Shopify is built, but shops can't connect until the Shopify app has its keys and Shopify has reviewed it.
 * Set shopifySoon to false in both faq.json files then, and "Coming soon" disappears from the public pages and the support chat.
 */
export const SHOPIFY_SOON: boolean = faq.shopifySoon
