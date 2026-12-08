export const MYLAR_PRODUCT = 'Standard Mylar Bag'
export const MYLAR_SIZE = '4 x 5 in. (eighth)'
export const MYLAR_REGULAR = 'Standard zipper'
export const MYLAR_CR = 'Child-resistant zipper'
export const MYLAR_GLOSS = 'Gloss'
export const MYLAR_MATTE = 'Matte'
export const MYLAR_SOFT_TOUCH = 'Soft-Touch'

export const MYLAR_QUANTITIES = [1000, 2000, 3000, 4000, 5000, 6000, 7000, 8000, 9000, 10000]

// Approved tier unit rates; round only the final order total in cents.
const BASE_PRICE_CENTS: Record<number, number> = {
  1000: 120000,
  2000: 240000,
  3000: 140000,
  4000: Math.round(140000 * 4000 / 3000),
  5000: 155000,
  6000: 186000,
  7000: 217000,
  8000: 224000,
  9000: 252000,
  10000: 280000,
}

export function mylarPriceCents(config: {
  size: string
  qty: number
  material: string
  finish: string
  rush: string
}): number {
  const base = BASE_PRICE_CENTS[config.qty]
  if (
    !base || config.size !== MYLAR_SIZE ||
    ![MYLAR_REGULAR, MYLAR_CR].includes(config.material) ||
    ![MYLAR_GLOSS, MYLAR_MATTE, MYLAR_SOFT_TOUCH].includes(config.finish) ||
    config.rush !== 'standard'
  ) {
    throw new Error('Invalid Mylar bag configuration')
  }
  return base + (config.material === MYLAR_CR ? 7500 : 0) +
    (config.finish === MYLAR_SOFT_TOUCH ? 5000 : 0)
}

export function authoritativeMylarPrice(item: {
  product: string
  size: string
  qty: number
  material: string
  finish: string
  rush: string
}): number | null {
  return item.product === MYLAR_PRODUCT ? mylarPriceCents(item) : null
}
