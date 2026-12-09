'use client'

import { useMedusaQuote } from '@/lib/medusa-quote'
import { medusaPreviewEnabled } from '@/lib/medusa-preview'

import MobileOptionSelect from '@/components/shop/MobileOptionSelect'

import { useState, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import ProductArtwork, { useProductOrder } from '@/components/shop/ProductArtwork'
import { unitPriceLabel } from '@/lib/unit-price'
import Button from '@/components/ui/Button'
import QuantityDropdown from '@/components/shop/QuantityDropdown'
import {
  QUANTITY_TIERS,
  TIER_DISCOUNTS,
  MATERIAL_LABELS,
  MATERIAL_DESCRIPTIONS,
  FINISH_LABELS,
  FINISH_DESCRIPTIONS,
  calculateCustomStickerPrice,
  type StickerMaterial,
  type StickerFinish,
} from '@/lib/pricing'

const FINISHES: StickerFinish[] = ['matte', 'gloss']

interface Props {
  productName: string
  /** Materials offered on this page; the first is preselected. */
  materials?: StickerMaterial[]
  /** Lock the existing finish contract when a product has no finish selector. */
  fixedFinish?: StickerFinish
  productPath?: string
}

export default function PricingCalculator({ productName, materials = ['standard'], productPath = '/shop/stickers', fixedFinish }: Props) {
  const MATERIALS = materials
  const [customWidth, setCustomWidth] = useState('')
  const [customHeight, setCustomHeight] = useState('')
  const [material, setMaterial] = useState<StickerMaterial>(materials[0])
  const [selectedFinish, setFinish] = useState<StickerFinish>('matte')
  const finish = fixedFinish ?? selectedFinish
  const [quantity, setQuantity] = useState<number>(100)
  const [customQty, setCustomQty] = useState('')
  const [showCustomQty, setShowCustomQty] = useState(false)
  const router = useRouter()

  const cw = parseFloat(customWidth) || 0
  const ch = parseFloat(customHeight) || 0
  const validSize = cw >= 0.5 && cw <= 52 && ch >= 0.5 && ch <= 240
  // Compute price for current selection
  const legacyPrice = useMemo(() => {
    if (medusaPreviewEnabled) return null
    if (!Number.isSafeInteger(quantity) || quantity < 50) return null
    if (!validSize) return null
    return calculateCustomStickerPrice(cw, ch, quantity, material, finish)
  }, [cw, ch, quantity, material, finish, validSize])

  // Quantity rows
  const qtyRows = useMemo(() => {
    if (medusaPreviewEnabled) return []
    if (!validSize) return []
    return QUANTITY_TIERS.map(qty => {
      const p = calculateCustomStickerPrice(cw, ch, qty, material, finish)
      return { qty, totalCents: p.totalCents, totalFmt: p.totalFormatted, save: TIER_DISCOUNTS[qty] ?? 0 }
    })
  }, [cw, ch, material, finish, validSize])

  const [retry, setRetry] = useState(0)
  const quoteState = useMedusaQuote({ engine: 'sticker', config: { widthIn: cw, heightIn: ch, quantity, material, finish, rush: 'standard' } }, retry)
  const price = medusaPreviewEnabled
    ? quoteState.status === 'ready'
      ? { totalCents: quoteState.quote.totalCents, totalFormatted: new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(quoteState.quote.totalCents / 100) }
      : null
    : legacyPrice

  const { addItem, artwork } = useProductOrder()
  const [added, setAdded] = useState(false)

  const handleOrder = () => {
    if (medusaPreviewEnabled) return
    if (!Number.isSafeInteger(quantity) || quantity < 50 || !price) return
    if (!validSize || !price) return
    addItem({
      product: productName,
      size: `${cw}" × ${ch}"`,
      qty: quantity,
      material,
      finish,
      rush: 'standard',
      totalCents: price.totalCents,
      totalFormatted: price.totalFormatted,
      productPath,
    })
    setAdded(true)
    setTimeout(() => setAdded(false), 2000)
  }

  const sectionLabel = 'block text-sm font-bold text-gray-900 mb-3'
  const radioRow = (active: boolean) =>
    `min-w-0 [overflow-wrap:anywhere] flex items-center justify-between px-3 py-3 rounded-lg border cursor-pointer transition-all duration-150 ${
      active ? 'border-lp-green bg-lp-green/5' : 'border-gray-200 bg-white hover:border-gray-300'
    }`
  const radioCircle = (active: boolean) =>
    `w-4 h-4 rounded-full border-2 flex-shrink-0 transition-colors ${
      active ? 'border-lp-green bg-lp-green' : 'border-gray-300 bg-white'
    }`

  return (
    <div className="w-full max-w-[600px] bg-white rounded-2xl border border-gray-200 shadow-sm p-6 sm:p-8">

      {/* ── Size ── */}
      <div className="mb-6">
        <p className={sectionLabel}>Size (inches)</p>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs text-gray-500 mb-1">Width (W)</label>
            <input
              type="number" min="0.5" max="52" step="0.25"
              value={customWidth} onChange={e => setCustomWidth(e.target.value)}
              placeholder="e.g. 3.5"
              className="w-full px-3 py-2.5 rounded-lg border border-gray-200 text-sm focus:outline-none focus:border-lp-green"
            />
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1">Length (L)</label>
            <input
              type="number" min="0.5" max="240" step="0.25"
              value={customHeight} onChange={e => setCustomHeight(e.target.value)}
              placeholder="e.g. 2.5"
              className="w-full px-3 py-2.5 rounded-lg border border-gray-200 text-sm focus:outline-none focus:border-lp-green"
            />
          </div>
        </div>
        <p className="text-xs text-gray-400 mt-2">Live customer pricing based on your dimensions and quantity.</p>
      </div>

      <div className="border-t border-gray-100 mb-6" />

      {/* ── Material ── */}
      <div className="mb-6">
        <p className={sectionLabel}>Select a material</p>
        <MobileOptionSelect label="Select a material" value={material} onChange={setMaterial} options={MATERIALS.map(value => ({ value, label: MATERIAL_LABELS[value], description: MATERIAL_DESCRIPTIONS[value], badge: value === 'holographic' ? 'Premium' : undefined }))} />
        <div className="hidden md:grid grid-cols-2 gap-2" data-option-grid>
          {MATERIALS.map(m => (
            <label key={m} className={radioRow(material === m)} onClick={() => setMaterial(m)}>
              <div className="flex min-w-0 items-center gap-2">
                <div className={radioCircle(material === m)} />
                <div>
                  <p className={`text-sm font-bold leading-snug ${material === m ? 'text-gray-900' : 'text-gray-700'}`}>
                    {MATERIAL_LABELS[m]}
                    {m === 'holographic' && (
                      <span className="ml-2 text-xs font-semibold text-lp-green bg-lp-green/10 px-1.5 py-0.5 rounded-full">Premium</span>
                    )}
                  </p>
                  <p className="text-xs font-normal leading-relaxed text-gray-500 mt-1">{MATERIAL_DESCRIPTIONS[m]}</p>
                </div>
              </div>
            </label>
          ))}
        </div>
      </div>

      <div className="border-t border-gray-100 mb-6" />

      {fixedFinish === undefined && (
        <>
          {/* ── Finish ── */}
          <div className="mb-6">
            <p className={sectionLabel}>Select a finish</p>
            <MobileOptionSelect label="Select a finish" value={finish} onChange={setFinish} options={FINISHES.map(value => ({ value, label: FINISH_LABELS[value], description: FINISH_DESCRIPTIONS[value] }))} />
            <div className="hidden md:grid grid-cols-2 gap-2" data-option-grid>
              {FINISHES.map(f => (
                <label key={f} className={radioRow(finish === f)} onClick={() => setFinish(f)}>
                  <div className="flex min-w-0 items-center gap-2">
                    <div className={radioCircle(finish === f)} />
                    <div>
                      <p className={`text-sm font-bold leading-snug ${finish === f ? 'text-gray-900' : 'text-gray-700'}`}>
                        {FINISH_LABELS[f]}
                          </p>
                      <p className="text-xs font-normal leading-relaxed text-gray-500 mt-1">{FINISH_DESCRIPTIONS[f]}</p>
                    </div>
                  </div>
                </label>
              ))}
            </div>
          </div>

          <div className="border-t border-gray-100 mb-6" />
        </>
      )}

      {/* ── Quantity ── */}
      <div className="mb-6">
        <p className={sectionLabel}>Select a quantity</p>
        {validSize && medusaPreviewEnabled ? (
          <select aria-label="Quantity" value={quantity} onChange={event => setQuantity(Number(event.target.value))} className="w-full rounded-lg border border-gray-200 bg-white px-4 py-3 text-sm">
            {QUANTITY_TIERS.map(qty => <option key={qty} value={qty}>{qty.toLocaleString()}</option>)}
          </select>
        ) : validSize ? (
          <QuantityDropdown unit="sticker"
            rows={qtyRows}
            value={quantity}
            showCustom={showCustomQty}
            customValue={customQty}
            onSelect={qty => { setQuantity(qty); setShowCustomQty(false) }}
            onSelectCustom={() => { setShowCustomQty(true); setQuantity(0); setCustomQty('') }}
            onCustomChange={val => {
              setCustomQty(val)
              const n = /^\d+$/.test(val) && Number.isSafeInteger(Number(val)) ? Number(val) : 0
              setQuantity(n >= 50 ? n : 0)
            }}
            minCustom={50}
            stepCustom={50}
          />
        ) : (
          <p className="text-sm text-gray-400 py-4 text-center">Enter dimensions above to see pricing</p>
        )}
      </div>

      <ProductArtwork artwork={artwork} />
      {medusaPreviewEnabled && <div role="status">Read-only pricing preview. Purchasing unavailable.
        {quoteState.status === 'loading' ? ' Loading price…' : quoteState.status !== 'ready' ? ' Price not available.' : ''}
        <button type="button" onClick={() => setRetry(value => value + 1)}>Retry pricing</button>
      </div>}
      {/* ── Price Footer + CTA ── */}
      {validSize && price && (
        <>
          <div className="border-t border-gray-200 pt-5 mb-4 flex items-end justify-between">
            <div>
              <p className="text-4xl font-bold text-gray-900 leading-none">{price?.totalFormatted ?? '—'}</p>
            </div>
            <p className="text-xs text-gray-400 pb-1">{unitPriceLabel(price.totalCents, quantity, 'sticker')}</p>
          </div>
          <div className="flex gap-2">
            <Button disabled={medusaPreviewEnabled || quantity < 50 || artwork.busy} onClick={handleOrder} size="lg" className="flex-1 !bg-lp-green hover:!bg-lp-green-dark text-white text-base font-semibold py-4 rounded-xl">
              {added ? '✓ Added to cart' : 'Add to cart'}
            </Button>
            <Button onClick={() => router.push('/cart')} size="lg" variant="secondary" className="px-4 py-4 rounded-xl border-gray-300 text-gray-700 hover:border-lp-green hover:text-lp-green">
              View cart
            </Button>
          </div>
          <p className="text-xs text-gray-400 text-center mt-3">
            Upload artwork · Proof before production · Shipping at checkout
          </p>
          <p className="text-xs text-center mt-2">
            <span className="text-gray-500">Need rush? Call us: </span>
            <a href="tel:3476030557" className="font-semibold text-lp-green hover:underline">347.603.0557</a>
          </p>
        </>
      )}
    </div>
  )
}
