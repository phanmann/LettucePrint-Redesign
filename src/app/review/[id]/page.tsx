import { notFound } from 'next/navigation'
import CustomerReview from './review'
export const dynamic = 'force-dynamic'
export const metadata = { title: 'Review your quote and proof', robots: { index: false, follow: false }, alternates: { canonical: null } }
export default async function ReviewPage({ params }: { params: Promise<{ id: string }> }) {
  if (process.env.NODE_ENV !== 'development' || process.env.LP_CUSTOMER_REVIEW_LOCAL_PILOT !== 'true') notFound()
  const { id } = await params
  if (!/^job_synthetic_[a-zA-Z0-9_-]+$/.test(id)) notFound()
  return <CustomerReview id={id} />
}
