import type { NextRequest } from 'next/server'
import { staffBff } from '@/lib/staff-bff'
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
const handle = async (request: NextRequest, context: { params: Promise<{ path: string[] }> }) => staffBff(request,(await context.params).path)
export { handle as GET, handle as POST, handle as DELETE }
