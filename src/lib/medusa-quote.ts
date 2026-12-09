'use client'

import { useEffect, useState } from 'react'
import { medusaPreviewEnabled } from './medusa-preview'

export type QuoteEngine = 'sticker' | 'spot-uv' | 'roll-label' | 'business-card' | 'premium-business-card'
type Dimensions = { widthIn: number; heightIn: number; quantity: number }
type Finish = 'matte' | 'gloss'
type Rush = 'standard' | '48hr' | '24hr'
export type QuoteRequest =
  | { engine: 'sticker'; config: Dimensions & { material: 'standard' | 'clear' | 'holographic'; finish: Finish; rush: Rush } }
  | { engine: 'spot-uv'; config: Dimensions & { hits: 1 | 2 | 3; rush: Rush } }
  | { engine: 'roll-label'; config: Dimensions & { material: 'standard' | 'bopp'; finish: Finish; applicationMethod: 'hand' | 'machine'; unwindEdge?: 'top' | 'bottom' | 'left' | 'right'; unwindFace?: 'in' | 'out' } }
  | { engine: 'business-card'; config: { quantity: number; weight: '14pt' | '16pt'; finish: Finish } }
  | { engine: 'premium-business-card'; config: { quantity: number; weight: import('./premium-business-card-pricing').CardWeight; finish: import('./premium-business-card-pricing').PremiumFinish; sides: 'single' | 'double'; spotSide?: 'front' | 'back' } }
export interface MedusaQuote {
  engine: QuoteEngine
  currencyCode: 'usd'
  unitPriceCents: number
  totalCents: number
  breakdown: { printedUnitCents: number; rushFeeCents: number }
  normalizedConfig: Record<string, unknown>
  display: { summary: string }
  rateVersion: number
}
export type QuoteState =
  | { status: 'off' | 'loading' | 'unavailable' | 'invalid'; quote?: never }
  | { status: 'ready'; quote: MedusaQuote }

export async function fetchMedusaQuote(request: QuoteRequest, signal: AbortSignal): Promise<QuoteState> {
  if (!medusaPreviewEnabled) return { status: 'off' }
  const base = process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL
  const key = process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY
  if (!base || !key) return { status: 'unavailable' }
  try {
    const response = await fetch(base.replace(/\/$/, '') + '/store/print-quote', {
      method: 'POST', signal, cache: 'no-store',
      headers: { 'content-type': 'application/json', 'x-publishable-api-key': key },
      body: JSON.stringify(request),
    })
    if (response.status === 400) return { status: 'invalid' }
    if (!response.ok) return { status: 'unavailable' }
    const { quote } = await response.json()
    if (!quote || quote.engine !== request.engine || quote.currencyCode !== 'usd' ||
        !Number.isSafeInteger(quote.totalCents) || quote.totalCents <= 0 ||
        !Number.isSafeInteger(quote.unitPriceCents) || quote.unitPriceCents < 0 ||
        !Number.isSafeInteger(quote.rateVersion) || quote.rateVersion <= 0) return { status: 'unavailable' }
    return { status: 'ready', quote }
  } catch {
    return { status: 'unavailable' }
  }
}

/** Keyed state prevents even a single render of the previous configuration's price. */
export function useMedusaQuote(request: QuoteRequest, retry = 0): QuoteState {
  const key = JSON.stringify(request)
  const [result, setResult] = useState<{ key: string; state: QuoteState } | null>(null)
  useEffect(() => {
    if (!medusaPreviewEnabled) return
    const controller = new AbortController()
    let active = true
    const timer = setTimeout(() => {
      void fetchMedusaQuote(JSON.parse(key), controller.signal).then(state => {
        if (active) setResult({ key: key + ':' + retry, state })
      })
    }, 250)
    return () => { active = false; clearTimeout(timer); controller.abort() }
  }, [key, retry])
  if (!medusaPreviewEnabled) return { status: 'off' }
  return result?.key === key + ':' + retry ? result.state : { status: 'loading' }
}
