import { medusaPreviewEnabled, MEDUSA_PURCHASING_BLOCKED } from '@/lib/medusa-preview'
import { authoritativeBusinessCardPrice } from '@/lib/business-card-checkout'
import { authoritativeTentPrice, isTentItem } from '@/lib/tent-pricing'
import { authoritativeBannerPrice } from '@/lib/banner-checkout'
import type { BannerConfiguration } from '@/lib/banner-pricing'
import { NextRequest, NextResponse } from 'next/server'
import { getStripe } from '@/lib/stripe'
import {
  calculateCustomStickerPrice,
  calculateCustomSpotUVPrice,
  type StickerFinish,
  type StickerMaterial,
  type SpotUVHits,
} from '@/lib/pricing'
import { authoritativeRollLabelPrice } from '@/lib/roll-label-checkout'
import { authoritativeMylarPrice } from '@/lib/mylar-pricing'
import { authoritativePrintPrice } from '@/lib/print-pricing'
import { STICKER_PRODUCT_MATERIALS } from '@/lib/sticker-catalog'
import {
  encodeRollLabelDirection,
  formatRollLabelDirection,
  isValidRollLabelDirection,
  type LabelApplicationMethod,
  type RollLabelDirection,
  type UnwindEdge,
  type UnwindFace,
} from '@/lib/roll-label-direction'

// ── Single-item checkout (legacy, still used by direct checkout flow) ─────────
interface SingleItemBody {
  size: string
  quantity: number
  material: string
  finish: string
  rush: string
  productName: string
  overridePriceCents?: number
  artworkUrl?: string
  artworkFilename?: string
}

// ── Multi-item cart checkout ──────────────────────────────────────────────────
interface CartItemBody {
  id: string
  product: string
  size: string
  qty: number
  material: string
  finish: string
  rush: string
  applicationMethod?: LabelApplicationMethod
  unwindEdge?: UnwindEdge
  unwindFace?: UnwindFace
  bannerConfiguration?: BannerConfiguration
  productPath?: string
  tentConfiguration?: unknown
  unitPriceCents?: number
  totalCents: number
  artworkUrl?: string
  artworkFilename?: string
}

interface CartCheckoutBody {
  items: CartItemBody[]
}

class InvalidCheckoutConfigurationError extends Error {}

// Only server-resolved amounts may reach Stripe; never use a browser price fallback.
function requireServerPrice(price: number | null | undefined): number {
  if (price == null) {
    throw new InvalidCheckoutConfigurationError('Online checkout is not available for this product. Please request a quote.')
  }
  if (!Number.isSafeInteger(price) || price <= 0) {
    throw new InvalidCheckoutConfigurationError('Invalid server price')
  }
  return price
}

function rollLabelDirectionForItem(item: CartItemBody): RollLabelDirection | null {
  if (!['Custom Roll Labels', 'Roll Labels'].includes(item.product)) return null

  const direction: RollLabelDirection = {
    applicationMethod: item.applicationMethod as LabelApplicationMethod,
    unwindEdge: item.unwindEdge,
    unwindFace: item.unwindFace,
  }
  if (!isValidRollLabelDirection(direction)) {
    throw new InvalidCheckoutConfigurationError('Invalid roll label application or unwind direction')
  }
  return direction
}

function isSingleItem(body: unknown): body is SingleItemBody {
  return typeof body === 'object' && body !== null && 'productName' in body
}

function isCartCheckout(body: unknown): body is CartCheckoutBody {
  return typeof body === 'object' && body !== null && 'items' in body && Array.isArray((body as CartCheckoutBody).items)
}

const RUSH_LABELS: Record<string, string> = {
  standard: '3–5 business days',
  '48hr': '48-hour rush',
  '24hr': '24-hour rush',
}

function parseDimensions(size: string): { width: number; height: number } {
  const match = size.match(/([0-9]+(?:\.[0-9]+)?)\s*(?:"|in)?\s*[×x]\s*([0-9]+(?:\.[0-9]+)?)/i)
  if (!match) throw new Error('Invalid sticker dimensions')
  return { width: Number(match[1]), height: Number(match[2]) }
}

function authoritativeStickerPrice(item: {
  product: string
  size: string
  qty: number
  material: string
  finish: string
  rush: string
}): number | null {
  const rush = item.rush === '48hr' || item.rush === '24hr' ? item.rush : 'standard'

  const allowedMaterials = Object.hasOwn(STICKER_PRODUCT_MATERIALS, item.product)
    ? STICKER_PRODUCT_MATERIALS[item.product]
    : undefined
  if (allowedMaterials) {
    const { width, height } = parseDimensions(item.size)
    if (!(allowedMaterials as string[]).includes(item.material)) {
      throw new Error('Invalid sticker material')
    }
    if (!['matte', 'gloss'].includes(item.finish)) {
      throw new Error('Invalid sticker finish')
    }
    return calculateCustomStickerPrice(
      width,
      height,
      item.qty,
      item.material as StickerMaterial,
      item.finish as StickerFinish,
      rush
    ).totalCents
  }

  if (item.product === 'Spot UV Stickers') {
    const { width, height } = parseDimensions(item.size)
    const hitsMatch = item.finish.match(/^([123])\s+Clear UV Hit(?:s)?$/)
    if (!['Spot UV', 'spot-uv'].includes(item.material) || !hitsMatch) {
      throw new Error('Invalid Spot UV configuration')
    }
    return calculateCustomSpotUVPrice(
      width,
      height,
      item.qty,
      Number(hitsMatch[1]) as SpotUVHits,
      rush
    ).totalCents
  }

  return null
}

export async function POST(req: NextRequest) {
  if (medusaPreviewEnabled || process.env.NEXT_PUBLIC_MEDUSA_PRICE_READ === 'true') return NextResponse.json({ error: MEDUSA_PURCHASING_BLOCKED }, { status: 403 })
  try {
    const body = await req.json()

    if (isCartCheckout(body)) {
      // ── Multi-item cart checkout ──────────────────────────────────────────
      const { items } = body
      if (items.some(item => /^(Premium Step and Repeat|EuroFit Backdrop|Pop-Up Display|SEG Pop-Up Stand) /.test(item.product))) {
        return NextResponse.json({ error: 'Backdrop checkout is awaiting destination-based UPS rates. Please contact us for a shipping quote.' }, { status: 409 })
      }

      if (!items.length) {
        return NextResponse.json({ error: 'Cart is empty' }, { status: 400 })
      }

      // The current Stripe flow only has a fixed shipping rate, not a UPS quote.
      // Fail closed for these banners until destination-rated UPS checkout exists.
      // Do not silently charge the generic rate or make shipping free.
      let containsBanner = false
      for (const item of items) {
        try {
          if (authoritativeBannerPrice(item) !== null) containsBanner = true
        } catch (error) {
          throw new InvalidCheckoutConfigurationError(error instanceof Error ? error.message : 'Invalid banner configuration')
        }
      }
      if (containsBanner) {
        return NextResponse.json({ error: 'UPS shipping rates for banners are not available yet. Please request a quote to arrange shipping.', code: 'BANNER_UPS_UNAVAILABLE' }, { status: 503 })
      }

      const lineItems = items.map((item) => {
        let secureTentPrice: ReturnType<typeof authoritativeTentPrice>
        try { secureTentPrice = authoritativeTentPrice(item) } catch (error) {
          throw new InvalidCheckoutConfigurationError(error instanceof Error ? error.message : 'Invalid tent configuration')
        }
        const secureStickerPrice = authoritativeStickerPrice(item)
        let secureRollLabelPrice: number | null
        try {
          secureRollLabelPrice = authoritativeRollLabelPrice(item)
        } catch (error) {
          throw new InvalidCheckoutConfigurationError(error instanceof Error ? error.message : 'Invalid roll label configuration')
        }
        let secureMylarPrice: number | null
        try {
          secureMylarPrice = authoritativeMylarPrice(item)
        } catch (error) {
          throw new InvalidCheckoutConfigurationError(error instanceof Error ? error.message : 'Invalid Mylar bag configuration')
        }
        let securePrintPrice: number | null
        try {
          securePrintPrice = authoritativePrintPrice(item)
        } catch (error) {
          throw new InvalidCheckoutConfigurationError(error instanceof Error ? error.message : 'Invalid print configuration')
        }
        const rollLabelDirection = rollLabelDirectionForItem(item)
        let secureCardPrice: number | null
        try {
          secureCardPrice = authoritativeBusinessCardPrice(item)
        } catch (error) {
          throw new InvalidCheckoutConfigurationError(error instanceof Error ? error.message : 'Invalid business card configuration')
        }
        const unitAmount = requireServerPrice(secureTentPrice?.totalCents ?? secureStickerPrice ?? secureRollLabelPrice ?? secureMylarPrice ?? securePrintPrice ?? secureCardPrice)
        const productionLabel = securePrintPrice !== null
          ? 'Standard production: 5–7 business days after proof approval'
          : secureTentPrice?.productionLabel ?? (secureRollLabelPrice !== null || secureMylarPrice !== null
          ? 'Standard production — timing confirmed after proof approval'
          : (RUSH_LABELS[item.rush] ?? item.rush))
        if (!Number.isInteger(unitAmount) || unitAmount <= 0) {
          throw new Error('Invalid item price')
        }
        return {
        price_data: {
          currency: 'usd',
          product_data: {
            name: item.product,
            description: [
              `Size: ${item.size}`,
              `Material: ${secureTentPrice?.material ?? item.material}`,
              `Finish: ${secureTentPrice?.description ?? item.finish}`,
              `Production: ${productionLabel}`,
              `Qty: ${item.qty}`,
              ...(rollLabelDirection ? [`Application: ${formatRollLabelDirection(rollLabelDirection)}`] : []),
            ].join(' · '),
            metadata: {
              cartItemId: item.id,
              size: item.size,
              qty: String(item.qty),
              material: secureTentPrice?.material ?? item.material,
              finish: secureTentPrice?.description ?? item.finish,
              rush: item.rush,
              ...(secureTentPrice && { tentConfiguration: JSON.stringify(item.tentConfiguration), tentUnitPriceCents: String(secureTentPrice.unitPriceCents) }),
              ...(rollLabelDirection && {
                applicationMethod: rollLabelDirection.applicationMethod,
                ...(rollLabelDirection.unwindEdge && { unwindEdge: rollLabelDirection.unwindEdge }),
                ...(rollLabelDirection.unwindFace && { unwindFace: rollLabelDirection.unwindFace }),
              }),
              ...(item.artworkUrl && { artworkUrl: item.artworkUrl }),
            },
          },
          unit_amount: unitAmount,
        },
        quantity: 1,
      }})

      // Build metadata for webhook — encode artwork info per item
      const artworkMeta: Record<string, string> = {}
      items.forEach((item, idx) => {
        if (item.artworkUrl) artworkMeta[`artwork_${idx}_url`] = item.artworkUrl
        if (item.artworkFilename) artworkMeta[`artwork_${idx}_name`] = item.artworkFilename
        artworkMeta[`item_${idx}_product`] = item.product
        artworkMeta[`item_${idx}_qty`] = String(item.qty)
        const rollLabelDirection = rollLabelDirectionForItem(item)
        if (rollLabelDirection) {
          artworkMeta[`item_${idx}_unwind`] = encodeRollLabelDirection(rollLabelDirection)
        }
      })

      const session = await getStripe().checkout.sessions.create({
        payment_method_types: ['card'],
        line_items: lineItems,
        mode: 'payment',
        shipping_address_collection: { allowed_countries: ['US', 'CA'] },
        shipping_options: [
          {
            shipping_rate: process.env.NODE_ENV === 'production'
              ? process.env.STRIPE_SHIPPING_RATE_LIVE!
              : process.env.STRIPE_SHIPPING_RATE_TEST!,
          },
        ],
        success_url: `${process.env.NEXT_PUBLIC_SITE_URL}/order-confirmation?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${process.env.NEXT_PUBLIC_SITE_URL}/cart`,
        metadata: {
          orderType: 'cart',
          itemCount: String(items.length),
          ...artworkMeta,
        },
      })

      return NextResponse.json({ url: session.url })

    } else if (isSingleItem(body)) {
      // ── Legacy single-item checkout ───────────────────────────────────────
      const {
        size, quantity, material, finish, rush,
        productName, artworkUrl, artworkFilename,
      } = body

      if (isTentItem({ product: productName })) {
        throw new InvalidCheckoutConfigurationError('Please configure your tent and use cart checkout.')
      }

      if (['Vinyl Banner', 'Double-Sided Banner'].includes(productName)) {
        return NextResponse.json({ error: 'Please configure your banner and request a quote for UPS shipping.', code: 'BANNER_UPS_UNAVAILABLE' }, { status: 503 })
      }


      const secureStickerPrice = authoritativeStickerPrice({
        product: productName,
        size,
        qty: quantity,
        material,
        finish,
        rush,
      })
      let secureRollLabelPrice: number | null
      try {
        secureRollLabelPrice = authoritativeRollLabelPrice({
          product: productName,
          size,
          qty: quantity,
          material,
          finish,
          rush,
        })
      } catch (error) {
        throw new InvalidCheckoutConfigurationError(error instanceof Error ? error.message : 'Invalid roll label configuration')
      }
      let secureMylarPrice: number | null
      try {
        secureMylarPrice = authoritativeMylarPrice({ product: productName, size, qty: quantity, material, finish, rush })
      } catch (error) {
        throw new InvalidCheckoutConfigurationError(error instanceof Error ? error.message : 'Invalid Mylar bag configuration')
      }
      let securePrintPrice: number | null
      try {
        securePrintPrice = authoritativePrintPrice({ product: productName, size, qty: quantity, material, rush })
      } catch (error) {
        throw new InvalidCheckoutConfigurationError(error instanceof Error ? error.message : 'Invalid print configuration')
      }
      let secureCardPrice: number | null
      try {
        secureCardPrice = authoritativeBusinessCardPrice({ product: productName, size, qty: quantity, material, finish, rush })
      } catch (error) {
        throw new InvalidCheckoutConfigurationError(error instanceof Error ? error.message : 'Invalid business card configuration')
      }
      const unitAmount = requireServerPrice(secureStickerPrice ?? secureRollLabelPrice ?? secureMylarPrice ?? securePrintPrice ?? secureCardPrice)
      const productionLabel = securePrintPrice !== null
        ? 'Standard production: 5–7 business days after proof approval'
        : secureRollLabelPrice !== null || secureMylarPrice !== null
        ? 'Standard production — timing confirmed after proof approval'
        : (RUSH_LABELS[rush] ?? rush)

      const session = await getStripe().checkout.sessions.create({
        payment_method_types: ['card'],
        line_items: [
          {
            price_data: {
              currency: 'usd',
              product_data: {
                name: productName,
                description: [
                  `Size: ${size}`,
                  `Material: ${material}`,
                  `Finish: ${finish}`,
                  `Production: ${productionLabel}`,
                  `Quantity: ${quantity}`,
                ].join(' · '),
                metadata: { size, quantity: String(quantity), material, finish, rush },
              },
              unit_amount: unitAmount,
            },
            quantity: 1,
          },
        ],
        mode: 'payment',
        shipping_address_collection: { allowed_countries: ['US', 'CA'] },
        shipping_options: [
          {
            shipping_rate: process.env.NODE_ENV === 'production'
              ? process.env.STRIPE_SHIPPING_RATE_LIVE!
              : process.env.STRIPE_SHIPPING_RATE_TEST!,
          },
        ],
        success_url: `${process.env.NEXT_PUBLIC_SITE_URL}/order-confirmation?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${process.env.NEXT_PUBLIC_SITE_URL}/shop/stickers`,
        metadata: {
          orderType: 'single',
          product: productName,
          size,
          quantity: String(quantity),
          material,
          finish,
          rush,
          ...(artworkUrl && { artworkUrl }),
          ...(artworkFilename && { artworkFilename }),
        },
      })

      return NextResponse.json({ url: session.url })
    } else {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 })
    }
  } catch (error) {
    if (error instanceof InvalidCheckoutConfigurationError) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }
    console.error('Checkout error:', error)
    return NextResponse.json({ error: 'Failed to create checkout session' }, { status: 500 })
  }
}
