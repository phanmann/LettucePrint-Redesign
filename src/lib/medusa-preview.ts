/** Only explicitly opted-in Vercel previews may use experimental pricing. */
export const medusaPreviewEnabled =
  process.env.NEXT_PUBLIC_MEDUSA_PRICE_READ === 'true' &&
  process.env.NEXT_PUBLIC_VERCEL_ENV === 'preview'

export const MEDUSA_PURCHASING_BLOCKED =
  'This pricing preview is read-only. Purchasing is unavailable.'
