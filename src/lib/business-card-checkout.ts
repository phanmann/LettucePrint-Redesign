import { calculatePrice as standardPrice } from './business-card-pricing'
import {
  calculatePrice as premiumPrice,
  FINISH_LABELS,
  getWeightsForFinish,
  hasSpotSideSelector,
  type PremiumFinish,
  type CardWeight,
} from './premium-business-card-pricing'

interface CardItem {
  product: string
  size: string
  qty: number
  material: string
  finish: string
  rush: string
}

/** Reuses the storefront tables and validates the serialized cart selections. */
export function authoritativeBusinessCardPrice(item: CardItem): number | null {
  if (!['Standard Business Cards', 'Premium Business Cards'].includes(item.product)) return null
  if (item.size !== '3.5" × 2"' || item.rush !== 'standard' ||
      !Number.isInteger(item.qty) || item.qty < 50 || item.qty > 1000 ||
      !['Single-sided', 'Double-sided'].includes(item.material)) {
    throw new Error('Invalid business card configuration. Quantities above 1,000 require a quote.')
  }
  if (item.product === 'Standard Business Cards') {
    const match = /^(Matte|Gloss) · (14|16) pt stock$/.exec(item.finish)
    if (!match) throw new Error('Invalid standard business card finish')
    return standardPrice(item.qty, match[1] === 'Matte' ? 'matte' : 'gloss', match[2] === '14' ? '14pt' : '16pt').totalCents
  }
  const match = /^(Soft Touch|Raised Spot Gloss|Raised Foil|Extra Thick) · (14|16|38) pt(?: · (Front side|Back side))?$/.exec(item.finish)
  if (!match) throw new Error('Invalid premium business card finish')
  const finish = (Object.keys(FINISH_LABELS) as PremiumFinish[]).find(key => FINISH_LABELS[key] === match[1])!
  const weight = (match[2] + 'pt') as CardWeight
  if (!getWeightsForFinish(finish).includes(weight) || hasSpotSideSelector(finish) !== Boolean(match[3])) {
    throw new Error('Invalid premium business card stock or finish side')
  }
  return premiumPrice(item.qty, finish, weight, item.material === 'Single-sided' ? 'single' : 'double', match[3] === 'Back side' ? 'back' : 'front').totalCents
}
