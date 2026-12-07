'use client'

import { unitPriceLabel } from '@/lib/unit-price'

export interface QtyRow {
  unitQuantity?: number
  label?: string
  note?: string
  qty: number
  totalFmt: string
  totalCents: number
  save: number // 0 = no badge
}

interface Props {
  unit?: string
  rows: QtyRow[]
  value: number
  showCustom?: boolean
  customValue?: string
  onSelect: (qty: number) => void
  onSelectCustom?: () => void
  onCustomChange?: (val: string) => void
  minCustom?: number
  maxCustom?: number
  stepCustom?: number
}

export default function QuantityDropdown({
  rows, value, showCustom = false, customValue = '', unit = 'unit',
  onSelect, onSelectCustom, onCustomChange, minCustom = 1, maxCustom,
}: Props) {
  const selected = rows.find(r => r.qty === value)
  return <div>
    <input aria-label="Quantity" type="number" min={minCustom} max={maxCustom} step={1}
      value={showCustom ? customValue : (selected?.unitQuantity ?? value)}
      onChange={e => {
        const raw = e.target.value
        const n = Number(raw)
        const row = rows.find(r => (r.unitQuantity ?? r.qty) === n)
        if (/^[1-9]\d*$/.test(raw) && Number.isSafeInteger(n) && n >= minCustom && row) onSelect(row.qty)
        else { onSelectCustom?.(); onCustomChange?.(raw) }
      }}
      className="w-full px-4 py-3 rounded-lg border border-gray-200 text-sm focus:outline-none focus:border-lp-green" />
    {!showCustom && selected && <p className="text-xs text-gray-500 mt-2">{selected.totalFmt} · {unitPriceLabel(selected.totalCents, selected.unitQuantity ?? selected.qty, unit)}</p>}
  </div>
}
