import { medusaPurchasingBlocked, MEDUSA_PURCHASING_BLOCKED } from '@/lib/medusa-preview'
import type { ReactNode } from 'react'

export default function PurchasingLayout({ children }: { children: ReactNode }) {
  if (medusaPurchasingBlocked) return <main className="pt-32 p-8" role="alert">{MEDUSA_PURCHASING_BLOCKED}</main>
  return children
}
