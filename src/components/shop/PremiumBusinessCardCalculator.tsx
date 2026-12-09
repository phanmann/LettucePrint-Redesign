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
  FINISH_LABELS,
  FINISH_DESCRIPTIONS,
  WEIGHT_LABELS,
  WEIGHT_DESCRIPTIONS,
  SPOT_SIDE_LABELS,
  calculatePrice,
  getQuantityBreaks,
  getWeightsForFinish,
  hasDifferentSidesPricing,
  hasSpotSideSelector,
  type PremiumFinish,
  type CardWeight,
  type SpotSide,
} from '@/lib/premium-business-card-pricing'

const FINISHES: PremiumFinish[] = ['soft-touch', 'raised-spot-gloss', 'raised-foil', 'extra-thick']

interface Props { productName: string }

export default function PremiumBusinessCardCalculator({ productName }: Props) {
  const [finish, setFinish] = useState<PremiumFinish>('soft-touch')
  const [weight, setWeight] = useState<CardWeight>('16pt')
  const [sides, setSides] = useState<'single' | 'double'>('double')
  const [spotSide, setSpotSide] = useState<SpotSide>('front')
  const [quantity, setQuantity] = useState<number>(100)
  const [customQty, setCustomQty] = useState('')
  const [showCustomQty, setShowCustomQty] = useState(false)
  const router = useRouter()

  // Update weight when finish changes
  const availableWeights = useMemo(() => getWeightsForFinish(finish), [finish])

  // Both mobile and desktop finish controls reset an incompatible stock together.
  const selectFinish = (nextFinish: PremiumFinish) => {
    setFinish(nextFinish)
    const weights = getWeightsForFinish(nextFinish)
    if (!weights.includes(weight)) setWeight(weights[0])
  }

  // Compute price
  const legacyPrice = useMemo(() => {
    if (medusaPreviewEnabled) return null
    if (!Number.isSafeInteger(quantity) || quantity < 50) return null
    return calculatePrice(quantity, finish, weight, sides, spotSide)
  }, [quantity, finish, weight, sides, spotSide])

  // Quantity rows
  const qtyRows = useMemo(() => {
    if (medusaPreviewEnabled) return []
    return getQuantityBreaks(finish, weight, sides, spotSide)
  }, [finish, weight, sides, spotSide])

  const [retry, setRetry] = useState(0)
  const quoteState = useMedusaQuote({ engine: 'premium-business-card', config: { quantity, finish, weight, sides, ...(hasSpotSideSelector(finish) ? { spotSide } : {}) } }, retry)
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
    const finishLabel = FINISH_LABELS[finish]
    const weightLabel = WEIGHT_LABELS[weight]
    const spotSideLabel = hasSpotSideSelector(finish) ? ` · ${SPOT_SIDE_LABELS[spotSide]}` : ''

    addItem({
      product: productName,
      size: '3.5" × 2"',
      qty: quantity,
      material: sides === 'single' ? 'Single-sided' : 'Double-sided',
      finish: `${finishLabel} · ${weightLabel}${spotSideLabel}`,
      rush: 'standard',
      totalCents: price.totalCents,
      totalFormatted: price.totalFormatted,
      productPath: '/shop/marketing-materials/business-cards/premium',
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

      {/* ── Finish ── */}
      <div className="mb-6">
        <p className={sectionLabel}>Premium finish</p>
        <MobileOptionSelect label="Premium finish" value={finish} onChange={selectFinish} options={FINISHES.map(value => ({ value, label: FINISH_LABELS[value], description: FINISH_DESCRIPTIONS[value] }))} />
        <div className="hidden md:grid grid-cols-2 gap-2" data-option-grid>
          {FINISHES.map(f => (
            <label key={f} className={radioRow(finish === f)} onClick={() => selectFinish(f)}>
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

      {/* ── Weight ── */}
      <div className="mb-6">
        <p className={sectionLabel}>Paper stock weight</p>
        <MobileOptionSelect label="Paper stock weight" value={weight} onChange={setWeight} options={availableWeights.map(value => ({ value, label: WEIGHT_LABELS[value], description: WEIGHT_DESCRIPTIONS[value] }))} />
        <div className="hidden md:grid grid-cols-2 gap-2" data-option-grid>
          {availableWeights.map(w => (
            <label key={w} className={radioRow(weight === w)} onClick={() => setWeight(w)}>
              <div className="flex min-w-0 items-center gap-2">
                <div className={radioCircle(weight === w)} />
                <div>
                  <p className={`text-sm font-bold leading-snug ${weight === w ? 'text-gray-900' : 'text-gray-700'}`}>
                    {WEIGHT_LABELS[w]}
                  </p>
                  <p className="text-xs font-normal leading-relaxed text-gray-500 mt-1">{WEIGHT_DESCRIPTIONS[w]}</p>
                </div>
              </div>
            </label>
          ))}
        </div>
      </div>

      {/* ── Sides (only for Soft Touch — different pricing) ── */}
      {hasDifferentSidesPricing(finish) && (
        <>
          <div className="border-t border-gray-100 mb-6" />
          <div className="mb-6">
            <p className={sectionLabel}>Printing sides</p>
            <MobileOptionSelect label="Printing sides" value={sides} onChange={setSides} options={[
              { value: 'single', label: 'Single-Sided', description: 'Print on front only.' },
              { value: 'double', label: 'Double-Sided', description: 'Print on both sides.' },
            ]} />
            <div className="hidden md:grid grid-cols-2 gap-2" data-option-grid>
              {[
                { id: 'single' as const, label: 'Single-Sided', desc: 'Print on front only.' },
                { id: 'double' as const, label: 'Double-Sided', desc: 'Print on both sides.' },
              ].map(s => (
                <label key={s.id} className={radioRow(sides === s.id)} onClick={() => setSides(s.id)}>
                  <div className="flex min-w-0 items-center gap-2">
                    <div className={radioCircle(sides === s.id)} />
                    <div>
                      <p className={`text-sm font-bold leading-snug ${sides === s.id ? 'text-gray-900' : 'text-gray-700'}`}>
                        {s.label}
                      </p>
                      <p className="text-xs font-normal leading-relaxed text-gray-500 mt-1">{s.desc}</p>
                    </div>
                  </div>
                </label>
              ))}
            </div>
          </div>
        </>
      )}

      {/* ── Spot Side (for Raised Spot Gloss / Raised Foil) ── */}
      {hasSpotSideSelector(finish) && (
        <>
          <div className="border-t border-gray-100 mb-6" />
          <div className="mb-6">
            <p className={sectionLabel}>{FINISH_LABELS[finish]} side</p>
            <p className="text-xs text-gray-500 mb-3">The {FINISH_LABELS[finish].toLowerCase()} finish is applied to one side only.</p>
            <MobileOptionSelect label={FINISH_LABELS[finish] + ' side'} value={spotSide} onChange={setSpotSide} options={[
              { value: 'front', label: 'Front side', description: 'Finish on the front, standard print on back.' },
              { value: 'back', label: 'Back side', description: 'Finish on the back, standard print on front.' },
            ]} />
            <div className="hidden md:grid grid-cols-2 gap-2" data-option-grid>
              {[
                { id: 'front' as SpotSide, label: 'Front side', desc: 'Finish on the front, standard print on back.' },
                { id: 'back' as SpotSide, label: 'Back side', desc: 'Finish on the back, standard print on front.' },
              ].map(s => (
                <label key={s.id} className={radioRow(spotSide === s.id)} onClick={() => setSpotSide(s.id)}>
                  <div className="flex min-w-0 items-center gap-2">
                    <div className={radioCircle(spotSide === s.id)} />
                    <div>
                      <p className={`text-sm font-bold leading-snug ${spotSide === s.id ? 'text-gray-900' : 'text-gray-700'}`}>
                        {s.label}
                      </p>
                      <p className="text-xs font-normal leading-relaxed text-gray-500 mt-1">{s.desc}</p>
                    </div>
                  </div>
                </label>
              ))}
            </div>
          </div>
        </>
      )}

      <div className="border-t border-gray-100 mb-6" />

      {/* ── Quantity ── */}
      <div className="mb-6">
        <p className={sectionLabel}>Select a quantity</p>
        {medusaPreviewEnabled ? (<select aria-label="Quantity" value={quantity} onChange={event => setQuantity(Number(event.target.value))} className="w-full rounded-lg border border-gray-200 bg-white px-4 py-3 text-sm">
            {QUANTITY_TIERS.map(qty => <option key={qty} value={qty}>{qty.toLocaleString()}</option>)}
          </select>) : (<QuantityDropdown unit="card"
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
        />)}
      </div>

      {quantity > 1000 && <p className="mb-4 text-sm text-gray-700">For more than 1,000 cards, please call 347.603.0557 for a quote.</p>}
      <ProductArtwork artwork={artwork} />
      {medusaPreviewEnabled && <div role="status">Read-only pricing preview. Purchasing unavailable.
        {quoteState.status === 'loading' ? ' Loading price…' : quoteState.status !== 'ready' ? ' Price not available.' : ''}
        <button type="button" onClick={() => setRetry(value => value + 1)}>Retry pricing</button>
      </div>}
      {/* ── Price Footer + CTA ── */}
      <div className="border-t border-gray-200 pt-5 mb-4 flex items-end justify-between">
        <div>
          <p className="text-4xl font-bold text-gray-900 leading-none">{price?.totalFormatted ?? '—'}</p>
        </div>
        <p className="text-sm text-gray-500 pb-1">{price ? unitPriceLabel(price.totalCents, quantity, 'card') : 'Enter a valid quantity'}</p>
      </div>
      <div className="flex gap-2">
        <Button disabled={medusaPreviewEnabled || quantity < 50 || artwork.busy || quantity > 1000} onClick={handleOrder} size="lg" className="flex-1 !bg-lp-green hover:!bg-lp-green-dark text-white text-base font-semibold py-4 rounded-xl">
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
    </div>
  )
}
