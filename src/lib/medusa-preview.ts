/** Only explicitly opted-in Vercel previews may use experimental pricing. */
export const medusaPreviewEnabled =
  process.env.NEXT_PUBLIC_MEDUSA_PRICE_READ === 'true' &&
  process.env.NEXT_PUBLIC_MEDUSA_VERIFIED_PREVIEW === 'true'

export const MEDUSA_PURCHASING_BLOCKED =
  'This pricing preview is read-only. Purchasing is unavailable.'

/** Opt-in always disables purchasing, including misconfigured environments. */
export const medusaPurchasingBlocked = process.env.NEXT_PUBLIC_MEDUSA_PRICE_READ === 'true'
