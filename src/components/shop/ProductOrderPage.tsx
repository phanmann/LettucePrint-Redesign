'use client'

import { normalizePresetQuantity } from '@/lib/preset-quantity'
import { selectQuantityRow } from '@/lib/signage-quantity'

import OrderShortcut from '@/components/shop/OrderShortcut'
import FaqSection from '@/components/seo/FaqSection'
import { departmentProductFaqs } from '@/lib/department-product-faqs'

import MobileOptionSelect from '@/components/shop/MobileOptionSelect'

import { useState } from 'react'
import RelatedProducts from '@/components/shop/RelatedProducts'
import BannerConfigurator from './BannerConfigurator'
import { defaultBannerConfiguration, type BannerKind } from '@/lib/banner-pricing'
import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
import Link from 'next/link'
import Button from '@/components/ui/Button'
import Badge from '@/components/ui/Badge'
import { Disclosure } from '@/components/shop/ProductDisclosure'
import { ArrowRight, CheckCircle, FileText, Layers, Zap } from 'lucide-react'
import ProductImageGallery from '@/components/shop/ProductImageGallery'
import { usePathname } from 'next/navigation'
import ProductArtwork, { useProductOrder } from '@/components/shop/ProductArtwork'
import QuantityDropdown from '@/components/shop/QuantityDropdown'
import { unitPriceLabel } from '@/lib/unit-price'
import JsonLd, { productJsonLd } from '@/components/seo/JsonLd'

export interface OptionGroup {
  label: string
  packages?: string[]
  options: { id: string; label: string; description: string; badge?: string }[]
}

export interface PricingRow {
  qty: number | string
  standardPrice: number
  rushPrice?: number
  note?: string
}

export interface PricingRule {
  selections: Record<string, string>
  pricingTable: PricingRow[]
}

export interface ProductOrderPageProps {
  captureConfiguration?: boolean
  minimumQuantity?: number
  initialQuantity?: number
  initialSelections?: Record<string, string>
  onSizeChange?: (size: string) => void
  cartProductName?: string
  cartPathsBySize?: Record<string, string>
  galleryPath?: string
  bannerKind?: BannerKind
  backdrop?: boolean
  name: string
  tagline: string
  breadcrumb: { label: string; href: string }[]
  badges?: string[]
  color: string
  optionGroups: OptionGroup[]
  pricingTable?: PricingRow[]
  pricingRules?: PricingRule[]
  pricingNote?: string
  quoteOnlyAddOns?: { name: string; description: string }[]
  specs: { label: string; value: string }[]
  artworkRequirements: { label: string; value: string }[]
  included: string[]
  parentHref: string
  relatedProducts?: { href: string; name: string; description: string; dark?: boolean }[]
  customNote?: string
  showQuantity?: boolean
  galleryBackground?: 'white' | 'muted'
}

function fmt(n: number) {
  return '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

function OptionLabel({ label }: { label: string }) {
  const parts = label.match(/^(.*?)\s*\(([^()]*)\)$/)
  if (!parts) return <>{label}</>
  return <>{parts[1]}<span className="block mt-1 text-xs font-normal leading-relaxed text-gray-500">{parts[2]}</span></>
}

// ─── Shared radio styles ──────────────────────────────────────────────────────
const sectionLabel = 'block text-sm font-bold text-gray-900 mb-3'
const radioRow = (active: boolean) =>
  `min-w-0 [overflow-wrap:anywhere] flex items-center gap-2 px-3 py-3 rounded-lg border cursor-pointer transition-all duration-150 ${
    active ? 'border-lp-green bg-lp-green/5' : 'border-gray-200 bg-white hover:border-gray-300'
  }`
const radioCircle = (active: boolean) =>
  `w-4 h-4 rounded-full border-2 flex-shrink-0 transition-colors ${
    active ? 'border-lp-green bg-lp-green' : 'border-gray-300 bg-white'
  }`

// ─── CTA block (reused in both desktop panel and mobile inline slot) ──────────
function CtaBlock({
  onClick,
  displayPrice,
  quantity,
  artwork,
  isRush,
  quoteShipping = false,
}: {
  onClick: () => void
  quantity: number
  artwork: ReturnType<typeof useProductOrder>['artwork']
  displayPrice: number | null
  isRush: boolean
  quoteShipping?: boolean
}) {
  return (
    <>
      <ProductArtwork artwork={artwork} />
      {displayPrice == null && <p className="mb-4 text-sm">This quantity requires a <Link href="/get-quote" className="underline">custom quote</Link>.</p>}
      {displayPrice != null && (
        <div className="flex items-baseline justify-between flex-wrap gap-2 mb-4">
          <span className="text-3xl font-bold text-gray-900">{fmt(displayPrice)}</span>
          <span className="text-sm text-gray-500">{unitPriceLabel(Math.round(displayPrice * 100), quantity)}</span>
          {isRush && (
            <span className="text-xs font-semibold text-amber-600 bg-amber-50 px-2 py-1 rounded-full flex items-center gap-1">
              <Zap size={11} /> Rush
            </span>
          )}
        </div>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-3">
        <Button
          onClick={onClick}
          disabled={artwork.busy || displayPrice == null || !Number.isSafeInteger(quantity) || quantity < 1}
          size="lg"
          className="w-full min-h-[64px] !bg-lp-green hover:!bg-lp-green-dark text-white text-base sm:text-lg font-extrabold py-4 rounded-xl"
        >
          Add to Cart
        </Button>
        <Link
          href="/cart"
          className="inline-flex min-h-[64px] items-center justify-center rounded-xl border-2 border-gray-300 bg-white px-8 text-base sm:text-lg font-extrabold uppercase tracking-wider text-gray-800 transition-all duration-200 hover:border-gray-400 hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lp-green focus-visible:ring-offset-2"
        >
          View Cart
        </Link>
      </div>
      <p className="text-xs text-gray-400 text-center mt-3">Upload artwork · Proof before production · {quoteShipping ? 'UPS shipping quoted to your address' : 'Shipping at checkout'}</p>
      <p className="text-xs text-center mt-2">
        <span className="text-gray-500">Need rush? Call us: </span>
        <a href="tel:3476030557" className="font-semibold text-lp-green hover:underline">347.603.0557</a>
      </p>
    </>
  )
}

// ─── Configurator panel (options only — no CTA) ───────────────────────────────
function ConfiguratorOptions({
  optionGroups,
  pricingTable,
  pricingNote,
  showQuantity,
  selections,
  setSelections,
  selectedRowIdx,
  setSelectedRowIdx,
  isRush,
  setIsRush,
  quantity,
  setQuantity,
  minimumQuantity = 1,
  signageQuantity = false,
}: {
  optionGroups: OptionGroup[]
  pricingTable?: PricingRow[]
  pricingNote?: string
  showQuantity?: boolean
  selections: Record<string, string>
  setSelections: (s: Record<string, string>) => void
  selectedRowIdx: number
  setSelectedRowIdx: (i: number) => void
  isRush: boolean
  setIsRush: (v: boolean) => void
  quantity: number
  setQuantity: (n: number) => void
  minimumQuantity?: number
  signageQuantity?: boolean
}) {
  const hasQtyTiers = pricingTable && pricingTable.length > 1
  const currentRow = pricingTable?.[selectedRowIdx]
  const hasRush = pricingTable?.some(r => r.rushPrice)

  return (
    <>
      {/* Quantity field */}
      {showQuantity && (
        <div className="mb-6">
          <p className={sectionLabel}>Quantity</p>
          {!signageQuantity ? <select aria-label="Quantity" value={quantity} onChange={e => { setSelectedRowIdx(-1); setQuantity(Number(e.target.value)) }} className="w-full border rounded-lg px-4 py-3">
            {Array.from(new Set([minimumQuantity, 100, 250, 500, 1000, 2500, 5000])).filter(value => value >= minimumQuantity).sort((a,b) => a-b).map(value => <option key={value} value={value}>{value.toLocaleString()} — Quote required</option>)}
          </select> : <label className="block text-sm">
          <input
            type="number"
            aria-label="Quantity"
            step={1}
            min={minimumQuantity}
            value={Number.isNaN(quantity) ? '' : quantity}
            onChange={e => { setSelectedRowIdx(-1); setQuantity(e.target.value === '' ? NaN : Number(e.target.value)) }}
            className="w-full border border-gray-200 rounded-lg px-4 py-3 text-sm font-medium text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-lp-green/30 focus:border-lp-green"
          /></label>}
          <div className="border-t border-gray-100 mt-6" />
        </div>
      )}

      {/* Qty selector — tiered pricing */}
      {hasQtyTiers && (
        <div className="mb-6">
          <p className={sectionLabel}>Quantity</p>
          <QuantityDropdown
            value={selectedRowIdx}
            minCustom={minimumQuantity}
            showCustom={selectedRowIdx === -1}
            customValue={Number.isNaN(quantity) ? "" : String(quantity)}
            onSelectCustom={() => setSelectedRowIdx(-1)}
            onCustomChange={value => setQuantity(/^[1-9]\d*$/.test(value) && Number.isSafeInteger(Number(value)) ? Number(value) : NaN)}
            onSelect={setSelectedRowIdx}
            rows={pricingTable!.map((row, i) => {
              const total = isRush && row.rushPrice ? row.rushPrice : row.standardPrice
              return { qty: i, label: String(typeof row.qty === 'number' ? row.qty.toLocaleString() : row.qty), note: row.note, totalCents: Math.round(total * 100), totalFmt: fmt(total), save: 0, unitQuantity: typeof row.qty === 'number' ? row.qty : parseInt(row.qty, 10) || 1 }
            })}
          />
          {pricingNote && <p className="text-xs text-gray-500 mt-2 leading-relaxed">{pricingNote}</p>}
          {hasRush && (
            <label role="checkbox" aria-checked={isRush} tabIndex={0} onKeyDown={e => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); setIsRush(!isRush) } }} className={`mt-2 ${radioRow(isRush)}`} onClick={() => setIsRush(!isRush)}>
              <div className={radioCircle(isRush)} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <Zap size={13} className={isRush ? 'text-amber-500' : 'text-gray-400'} />
                  <p className="text-sm font-bold text-gray-900">Rush production</p>
                  <span className="text-xs font-semibold text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded-full">Next day</span>
                </div>
                <p className="text-xs font-normal leading-relaxed text-gray-500 mt-1">
                  {currentRow?.rushPrice
                    ? `Add ${fmt(currentRow.rushPrice - currentRow.standardPrice)} — total ${fmt(currentRow.rushPrice)}`
                    : 'Price on request'}
                </p>
              </div>
            </label>
          )}
          <div className="border-t border-gray-100 mt-6 mb-0" />
        </div>
      )}
      {/* Option groups */}
      {optionGroups.map((group, i) => (
        <div key={group.label}>
          <div className="mb-6">
            <p className={sectionLabel}>{group.label}</p>
            <MobileOptionSelect desktop={group.label === 'Size'} label={group.label} value={selections[group.label] ?? ''} onChange={value => setSelections({ ...selections, [group.label]: value })} options={group.options.map(option => ({ value: option.id, label: option.label, description: option.description, badge: option.badge }))} />
            <div className={group.label === 'Size' ? 'hidden' : 'hidden md:grid grid-cols-2 gap-2'} data-option-grid>
              {group.options.map(opt => (
                <label
                  key={opt.id}
                  role="radio"
                  aria-label={opt.label}
                  aria-checked={selections[group.label] === opt.id}
                  tabIndex={0}
                  onKeyDown={e => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); setSelections({ ...selections, [group.label]: opt.id }) } }}
                  className={radioRow(selections[group.label] === opt.id)}
                  onClick={() => setSelections({ ...selections, [group.label]: opt.id })}
                >
                  <div className={radioCircle(selections[group.label] === opt.id)} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className={`text-sm font-bold leading-snug ${selections[group.label] === opt.id ? 'text-gray-900' : 'text-gray-700'}`}>
                        <OptionLabel label={opt.label} />
                      </p>
                      {opt.badge && (
                        <span className="text-xs font-semibold text-lp-green bg-lp-green/10 px-1.5 py-0.5 rounded-full">
                          {opt.badge}
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-normal leading-relaxed text-gray-500 mt-1">{opt.description}</p>
                  </div>
                </label>
              ))}
            </div>
          </div>
          {(i < optionGroups.length - 1 || pricingTable) && (
            <div className="border-t border-gray-100 mb-6" />
          )}
        </div>
      ))}



      {/* Single-unit rush toggle */}
      {pricingTable && pricingTable.length === 1 && hasRush && (
        <div className="mb-6">
          <label role="checkbox" aria-checked={isRush} tabIndex={0} onKeyDown={e => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); setIsRush(!isRush) } }} className={`mb-3 ${radioRow(isRush)}`} onClick={() => setIsRush(!isRush)}>
            <div className={radioCircle(isRush)} />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <Zap size={13} className={isRush ? 'text-amber-500' : 'text-gray-400'} />
                <p className="text-sm font-bold text-gray-900">Rush production</p>
                <span className="text-xs font-semibold text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded-full">Next day</span>
              </div>
              <p className="text-xs font-normal leading-relaxed text-gray-500 mt-1">
                {pricingTable[0].rushPrice
                  ? `+${fmt(pricingTable[0].rushPrice - pricingTable[0].standardPrice)} — total ${fmt(pricingTable[0].rushPrice)}`
                  : 'Price on request'}
              </p>
            </div>
          </label>
          <div className="border-t border-gray-100 mb-0" />
        </div>
      )}
    </>
  )
}

// ─── Main page ────────────────────────────────────────────────────────────────
export default function ProductOrderPage({
  captureConfiguration = false,
  minimumQuantity = 1,
  initialQuantity = 1,
  initialSelections,
  onSizeChange,
  cartProductName,
  galleryPath,
  cartPathsBySize,
  backdrop = false,
  name,
  tagline,
  breadcrumb,
  badges = [],
  optionGroups,
  pricingTable,
  pricingRules,
  pricingNote,
  quoteOnlyAddOns,
  specs,
  artworkRequirements,
  included,
  relatedProducts = [],
  customNote,
  showQuantity,
  galleryBackground,
  bannerKind,
}: ProductOrderPageProps) {
  const [bannerConfiguration, setBannerConfiguration] = useState(() => defaultBannerConfiguration(bannerKind ?? 'vinyl'))
  const pathname = usePathname()
  const bannerSize = pathname.startsWith('/shop/signage/banners/') && !bannerKind
    ? specs.find(spec => spec.label === 'Size')?.value
    : undefined
  const bannerSizeSection = bannerSize ? (
    <section aria-label="Size / dimensions" className="mb-6">
      <h2 className="text-sm font-semibold text-gray-900">Size / dimensions</h2>
      <p className="mt-2 text-sm text-gray-700">{bannerSize}</p>
    </section>
  ) : null
  const faqs = departmentProductFaqs({ path: pathname, name, specs, artworkRequirements, optionGroups, priced: Boolean(pricingTable?.length || pricingRules?.length || bannerKind) })
  const order = useProductOrder()
  const { addItem, artwork } = order

  // ── Lifted configurator state ──────────────────────────────────────────────
  const [storedSelections, setSelections] = useState<Record<string, string>>(() =>
    Object.fromEntries(optionGroups.map(g => [g.label, initialSelections?.[g.label] ?? g.options[0].id]))
  )
  // Reconcile changing per-size groups without remounting quantity state.
  const selections = Object.fromEntries(optionGroups.map(group => [
    group.label,
    group.options.some(option => option.id === storedSelections[group.label])
      ? storedSelections[group.label] : group.options[0].id,
  ]))
  const updateSelections = (next: Record<string, string>) => {
    setSelections(next)
    if (next.Size !== selections.Size) onSizeChange?.(next.Size)
  }
  const [selectedRowIdx, setSelectedRowIdx] = useState(0)
  const [isRush, setIsRush] = useState(false)
  const [quantity, setQuantity] = useState(initialQuantity)

  const visibleGroups = optionGroups.filter(g => !g.packages || g.packages.includes(selections.Package))

  const matchedPricingRule = pricingRules?.find(rule =>
    Object.entries(rule.selections).every(([group, option]) => selections[group] === option)
  )
  const activePricingTable = matchedPricingRule?.pricingTable ?? pricingTable
  const [previousTiers, setPreviousTiers] = useState(activePricingTable)
  const [previousShowQuantity, setPreviousShowQuantity] = useState(showQuantity)
  if (previousTiers !== activePricingTable || previousShowQuantity !== showQuantity) {
    setPreviousTiers(activePricingTable)
    setPreviousShowQuantity(showQuantity)
    if (!pathname.startsWith('/shop/signage/')) {
      const previousQuantity = selectedRowIdx >= 0 && !previousShowQuantity
        ? Number(previousTiers?.[selectedRowIdx]?.qty) : quantity
      const presets = showQuantity
        ? Array.from(new Set([minimumQuantity, 100, 250, 500, 1000, 2500, 5000])).filter(q => q >= minimumQuantity).sort((a, b) => a - b)
        : (activePricingTable ?? []).map(row => Number(row.qty))
      const normalized = normalizePresetQuantity(previousQuantity, presets)
      if (normalized !== undefined) {
        setQuantity(normalized)
        setSelectedRowIdx(showQuantity ? -1 : presets.indexOf(normalized))
      }
    }
  }
  const activeRowIdx = Math.min(selectedRowIdx, Math.max((activePricingTable?.length ?? 1) - 1, 0))
  const currentRow = selectQuantityRow(activePricingTable, selectedRowIdx, activeRowIdx, quantity, pathname.startsWith('/shop/signage/') && Boolean(showQuantity))
  const effectiveIsRush = isRush && Boolean(currentRow?.rushPrice)
  const unitPrice = currentRow
    ? effectiveIsRush && currentRow.rushPrice ? currentRow.rushPrice : currentRow.standardPrice
    : null

  const displayPrice = (showQuantity || selectedRowIdx === -1) && (!Number.isSafeInteger(quantity) || quantity < minimumQuantity) ? null : unitPrice == null ? null : Math.round(unitPrice * 100) * (backdrop || (showQuantity && currentRow?.qty === 1) ? quantity : 1) / 100

  const selectedOptionLabels = visibleGroups.map(group => ({
    group: group.label,
    label: group.options.find(option => option.id === selections[group.label])?.label ?? selections[group.label],
  }))
  const getSelectedLabel = (labels: string[]) =>
    selectedOptionLabels.find(option =>
      labels.some(label => option.group.toLowerCase().includes(label))
    )?.label ?? ''

  const itemQty = showQuantity || selectedRowIdx === -1
      ? quantity
      : typeof currentRow?.qty === 'number'
        ? currentRow.qty
        : parseInt(String(currentRow?.qty ?? 1), 10) || 1

  const handleAddToCart = () => {
    if (displayPrice == null || !Number.isFinite(displayPrice) || !Number.isSafeInteger(itemQty) || itemQty < minimumQuantity) return
    const material = getSelectedLabel(['material', 'stock', 'paper', 'seal']) || selectedOptionLabels[0]?.label || 'Standard'
    const finish = getSelectedLabel(['finish', 'hardware', 'coating', 'lamination']) || selectedOptionLabels[1]?.label || 'Standard'
    const size = getSelectedLabel(['size', 'dimension']) || 'Configured product'
    const price = displayPrice ?? 0

    addItem({
      product: cartProductName ?? name,
      size: backdrop ? specs.find(s => s.label === 'Size')?.value ?? size : size,
      ...(captureConfiguration ? { configuration: Object.fromEntries(selectedOptionLabels.map(o => [o.group, o.label])) } : {}),
      ...(backdrop ? { configuration: Object.fromEntries(selectedOptionLabels.map(o => [o.group, o.label])), unitPriceCents: Math.round((unitPrice ?? 0) * 100) } : {}),
      qty: itemQty,
      material,
      finish: (backdrop || captureConfiguration) ? selectedOptionLabels.map(o => o.group + ': ' + o.label).join(' · ') : finish,
      rush: effectiveIsRush ? '24hr' : 'standard',
      totalCents: Math.round(price * 100),
      totalFormatted: captureConfiguration && displayPrice == null ? 'Quote pending' : fmt(price),
      productPath: cartPathsBySize?.[size] ?? pathname,
    })
  }

  return (
    <>
      <Navbar />
      <main className="pt-[72px]">
        {/* Breadcrumb */}
        <div className="bg-gray-50 border-b border-gray-100">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3">
            <nav className="flex items-center gap-2 text-xs text-gray-500 flex-wrap">
              <Link href="/" className="hover:text-lp-green transition-colors">Home</Link>
              {breadcrumb.map((crumb, i) => (
                <span key={i} className="flex items-center gap-2">
                  <span>/</span>
                  {i === breadcrumb.length - 1 ? (
                    <span className="text-gray-900 font-medium">{crumb.label}</span>
                  ) : (
                    <Link href={crumb.href} className="hover:text-lp-green transition-colors">{crumb.label}</Link>
                  )}
                </span>
              ))}
            </nav>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,520px)] gap-12 items-start">

            {/* Right — Configurator panel: desktop only (hidden on mobile, rendered inline in left col) */}
            <div className="hidden lg:block lg:order-last product-order-panel">
              <div className="w-full max-w-[600px] bg-white rounded-2xl border border-gray-200 shadow-sm p-6 sm:p-8">
                {bannerKind ? <BannerConfigurator order={order} kind={bannerKind} configuration={bannerConfiguration} onConfigurationChange={setBannerConfiguration} /> : <>
                {bannerSizeSection}
                <ConfiguratorOptions
                  signageQuantity={pathname.startsWith('/shop/signage/')}
                  optionGroups={visibleGroups}
                  pricingTable={activePricingTable}
                  pricingNote={pricingNote}
                  showQuantity={showQuantity}
                  selections={selections}
                  setSelections={updateSelections}
                  selectedRowIdx={activeRowIdx}
                  setSelectedRowIdx={setSelectedRowIdx}
                  isRush={isRush}
                  setIsRush={setIsRush}
                  quantity={quantity}
                  setQuantity={setQuantity}
                  minimumQuantity={minimumQuantity}
                />
                <div className={activePricingTable ? 'pt-5' : 'border-t border-gray-200 pt-5'}>
                  <CtaBlock
                    onClick={handleAddToCart}
                    displayPrice={displayPrice}
                    quantity={itemQty}
                    artwork={artwork}
                    quoteShipping={backdrop}
                    isRush={effectiveIsRush}
                  />
                </div>
                </>}
              </div>
            </div>

            {/* Left — Product info (full width on mobile) */}
            <div className="lg:order-first">
              <div className="mb-8">
                {badges.length > 0 && (
                  <div className="flex items-center gap-2 mb-4 flex-wrap">
                    {badges.map(b => (
                      <Badge key={b} variant={b === 'Premium' ? 'popular' : b === 'Rush' ? 'rush' : 'new'}>
                        {b}
                      </Badge>
                    ))}
                  </div>
                )}
                <h1 className="text-h1 font-semibold text-gray-900 mb-4">{name}</h1>
                <p className="text-body-lg text-gray-600 leading-relaxed">{tagline}</p>
                {backdrop && <p className="mt-4 text-sm text-gray-600">Ships direct to you via UPS. Shipping address required; we confirm the UPS rate with your quote. Shipping is always charged. Standard: production 3 business days after proof approval + UPS transit. Rush: next-day production +40% including add-ons; proof approved before noon ET; expedited shipping required.</p>}
              </div>

              {/* Image gallery */}
              <ProductImageGallery background={galleryBackground} productPath={galleryPath} />

              {/* Mobile-only configurator — inline after gallery, hidden on desktop */}
              <div data-mobile-order-module role="region" aria-label="Order options" tabIndex={-1} className="lg:hidden mb-8 product-order-target">
                <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-6">
                  {bannerKind ? <BannerConfigurator order={order} kind={bannerKind} configuration={bannerConfiguration} onConfigurationChange={setBannerConfiguration} /> : <>
                  {bannerSizeSection}
                <ConfiguratorOptions
                  signageQuantity={pathname.startsWith('/shop/signage/')}
                    optionGroups={visibleGroups}
                    pricingTable={activePricingTable}
                    pricingNote={pricingNote}
                    showQuantity={showQuantity}
                    selections={selections}
                    setSelections={updateSelections}
                    selectedRowIdx={activeRowIdx}
                    setSelectedRowIdx={setSelectedRowIdx}
                    isRush={isRush}
                    setIsRush={setIsRush}
                    quantity={quantity}
                    setQuantity={setQuantity}
                    minimumQuantity={minimumQuantity}
                  />
                  <div className={activePricingTable ? 'pt-5' : 'border-t border-gray-200 pt-5'}>
                    <CtaBlock
                      onClick={handleAddToCart}
                      displayPrice={displayPrice}
                    quantity={itemQty}
                    artwork={artwork}
                    quoteShipping={backdrop}
                      isRush={effectiveIsRush}
                    />
                  </div>
                  </>}
                </div>
              </div>

              {/* Every order includes */}
              <div className="bg-lp-green/5 rounded-card border border-lp-green/20 p-6 mb-8">
                <h2 className="text-small font-semibold text-lp-green uppercase tracking-wider mb-4">
                  Every order includes
                </h2>
                <ul className="space-y-2.5">
                  {included.map(item => (
                    <li key={item} className="flex items-center gap-3 text-small text-gray-700">
                      <CheckCircle size={15} className="text-lp-green flex-shrink-0" />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>

              {/* Specs */}
              <div className="mb-8 border border-gray-200 rounded-card px-5 py-4">
                <Disclosure
                  title={
                    <span className="flex items-center gap-2">
                      <Layers size={16} className="text-gray-500" />
                      <span className="text-small font-semibold text-gray-500 uppercase tracking-wider">
                        Specifications
                      </span>
                    </span>
                  }
                >
                  <div className="divide-y divide-gray-100">
                    {specs.map(spec => (
                      <div key={spec.label} className="flex justify-between py-3">
                        <span className="text-small font-semibold text-gray-500">{spec.label}</span>
                        <span className="text-small text-gray-900 text-right max-w-[60%]">{spec.value}</span>
                      </div>
                    ))}
                  </div>
                </Disclosure>
              </div>

              {/* Artwork Requirements */}
              {artworkRequirements.length > 0 && (
                <div className="bg-white rounded-card border border-gray-200 px-5 py-4 mb-8">
                  <Disclosure
                    title={
                      <span className="flex items-center gap-2">
                        <FileText size={16} className="text-gray-500" />
                        <span className="text-small font-semibold text-gray-500 uppercase tracking-wider">
                          Artwork Requirements
                        </span>
                      </span>
                    }
                  >
                    <div className="space-y-2">
                      {artworkRequirements.map(req => (
                        <div key={req.label} className="flex justify-between">
                          <span className="text-small font-semibold text-gray-500">{req.label}</span>
                          <span className="text-small text-gray-700 text-right max-w-[55%]">{req.value}</span>
                        </div>
                      ))}
                    </div>
                    <p className="text-xs text-gray-500 mt-4 pt-4 border-t border-gray-100">
                      Don&apos;t have print-ready files? Our design team can help.{' '}
                      <Link href="/get-quote" className="text-lp-green font-semibold hover:underline">
                        Ask about design services →
                      </Link>
                    </p>
                  </Disclosure>
                </div>
              )}

              {quoteOnlyAddOns && quoteOnlyAddOns.length > 0 && (
                <div className="mb-8 rounded-card border border-gray-200 bg-gray-50 p-6">
                  <h2 className="text-h4 font-semibold text-gray-900 mb-3">Specialty finishes</h2>
                  <p className="text-small text-gray-600 mb-4">Available by custom quote; not included in the online prices above.</p>
                  <div className="space-y-3">
                    {quoteOnlyAddOns.map(addOn => (
                      <div key={addOn.name} className="flex items-start justify-between gap-3 rounded-lg border border-gray-200 bg-white p-3">
                        <div>
                          <p className="text-sm font-semibold text-gray-900">{addOn.name}</p>
                          <p className="text-xs text-gray-500 mt-1">{addOn.description}</p>
                        </div>
                        <Link href="/get-quote" className="shrink-0 text-xs font-semibold text-lp-green hover:underline">Get a quote</Link>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {faqs.length > 0 && <FaqSection faqs={faqs} />}

              {/* Custom escape */}
              <div className="rounded-card border border-gray-200 p-6">
                <h2 className="text-h4 font-semibold text-gray-900 mb-2">Need something custom?</h2>
                <p className="text-small text-gray-600 mb-4">
                  {customNote ?? "Unusual sizes, specialty materials, bulk orders, or branded packaging? Let's talk."}
                </p>
                <Link
                  href="/get-quote"
                  className="inline-flex items-center gap-2 text-small font-semibold text-lp-green hover:text-lp-green-dark transition-colors"
                >
                  Request a custom quote <ArrowRight size={14} />
                </Link>
              </div>

            </div>
          </div>
          <div className="product-order-related"><RelatedProducts currentPath={pathname} preferred={relatedProducts.map(product => product.href)} /></div>
        </div>
        <JsonLd data={productJsonLd({ name, description: tagline, path: pathname, lowPrice: [...(pricingTable ?? []), ...(pricingRules ?? []).flatMap(r => r.pricingTable)].reduce<number | undefined>((min, row) => (min === undefined || row.standardPrice < min ? row.standardPrice : min), undefined) })} />
      </main>
      <OrderShortcut /><Footer />
    </>
  )
}
