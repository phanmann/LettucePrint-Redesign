import { notFound } from 'next/navigation'
import { staffPilotEnabled } from '@/lib/staff-bff'
import StaffPilot from './staff-pilot'
export const dynamic = 'force-dynamic'
export const metadata = { title:'Staff workspace', robots:{index:false,follow:false}, alternates:{canonical:null} }
export default function StaffPage() {
  if (!staffPilotEnabled()) notFound()
  return <StaffPilot />
}
