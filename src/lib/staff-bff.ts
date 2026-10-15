import 'server-only'
import { protectedStaffConfig } from './staff-protected-config'
import { protectedStaffBff } from './staff-protected-bff'
import { configuredStaffStore } from './staff-session-postgres'
import { NextRequest, NextResponse } from 'next/server'
import { ABSOLUTE_MS, STAFF_COOKIE, sameSecret, staffBackendPath } from './staff-session-core'
let sharedStore: ReturnType<typeof configuredStaffStore> | undefined
function getStore() { return sharedStore ??= configuredStaffStore() }
export function staffPilotEnabled() { return (process.env.LP_STAFF_LOCAL_PILOT === 'true' && process.env.NODE_ENV === 'development') || Boolean(protectedStaffConfig()) }
function secureCookie() { return process.env.LP_STAFF_ORIGIN?.startsWith('https://') === true }
function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { 'Cache-Control':'no-store', 'Referrer-Policy':'no-referrer', 'X-Content-Type-Options':'nosniff' } })
}
function forget(response: NextResponse) { response.cookies.set(STAFF_COOKIE, '', { httpOnly:true, sameSite:'strict', secure:secureCookie(), path:'/staff', maxAge:0 }); return response }
function originOK(req: NextRequest) {
  const expected = process.env.LP_STAFF_ORIGIN
  return Boolean(expected && req.headers.get('origin') === expected && (!req.headers.get('sec-fetch-site') || req.headers.get('sec-fetch-site') === 'same-origin'))
}
async function backend(route: string, bearer?: string, body?: unknown, key?: string) {
  const url = new URL(process.env.LP_STAFF_MEDUSA_URL ?? '')
  if (!['127.0.0.1','localhost'].includes(url.hostname) || url.protocol !== 'http:' || url.username || url.password || url.pathname !== '/') throw new Error('Local pilot backend required')
  const response = await fetch(new URL(route,url), { method: body === undefined ? 'GET':'POST', cache:'no-store', redirect:'error', signal:AbortSignal.timeout(15000),
    headers:{ ...(bearer ? { Authorization:'Bearer '+bearer }:{}), ...(body === undefined ? {} : {'Content-Type':'application/json'}), ...(key ? {'Idempotency-Key':key}:{}) },
    body:body === undefined ? undefined : JSON.stringify(body) })
  return { status:response.status, data:await response.json() }
}
export async function staffBff(req: NextRequest, parts: string[]) {
  if (process.env.NODE_ENV === 'production') return protectedStaffBff(req, parts)
  if (!staffPilotEnabled()) return json({message:'Not found'},404)
  try {
    const store = getStore()
    const isSession = parts.length === 1 && parts[0] === 'session'
    if (!['GET','POST','DELETE'].includes(req.method)) return json({message:'Method not allowed'},405)
    if (req.method !== 'GET' && !originOK(req)) return json({message:'Same-origin request required'},403)
    const token = req.cookies.get(STAFF_COOKIE)?.value
    if (isSession && req.method === 'POST') {
      if (await store.limited('login',20)) return json({message:'Too many login attempts; try again shortly'},429)
      const raw = await req.text()
      if (raw.length > 2048) return json({message:'Invalid login'},400)
      const input = JSON.parse(raw) as Record<string,unknown>
      if (Object.keys(input).some(k => !['email','password'].includes(k)) || typeof input.email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email) || typeof input.password !== 'string' || !input.password || input.password.length > 512) return json({message:'Email and password required'},400)
      const auth = await backend('/auth/user/emailpass',undefined,input)
      if (auth.status >= 500) return json({message:'Staff authorization unavailable'},503)
      if (auth.status !== 200 || typeof auth.data.token !== 'string') return json({message:'Staff sign-in failed'},401)
      const me = await backend('/admin/lp/cockpit/me',auth.data.token)
      if (me.status !== 200) return json({message:'Active staff membership required'},403)
      const issued = await store.create(auth.data.token,token)
      const response = json({ user:me.data, csrf:issued.session.csrf })
      response.cookies.set(STAFF_COOKIE,issued.token,{httpOnly:true,sameSite:'strict',secure:secureCookie(),path:'/staff',maxAge:ABSOLUTE_MS/1000})
      return response
    }
    const session = token ? await store.read(token) : null
    if (!session || !token) return forget(json({message:'Sign in required'},401))
    if (req.method !== 'GET' && !sameSecret(req.headers.get('x-lp-csrf'),session.csrf)) return json({message:'Invalid request token'},403)
    if (isSession && req.method === 'DELETE') { await store.remove(token); return forget(json({ok:true})) }
    const me = await backend('/admin/lp/cockpit/me',session.bearer)
    if (me.status === 401 || me.status === 403) { await store.remove(token); return forget(json({message:'Staff session expired or revoked'},401)) }
    if (me.status !== 200) return json({message:'Staff authorization unavailable'},503)
    if (isSession && req.method === 'GET') return json({user:me.data,csrf:session.csrf})
    const route = staffBackendPath(parts,req.method)
    if (!route) return json({message:'Not found'},404)
    if (req.method !== 'GET' && await store.limited('mutation:'+token,60)) return json({message:'Too many requests'},429)
    let body:unknown
    if (req.method === 'POST') { const raw = await req.text(); if (raw.length > 32768) return json({message:'Request too large'},413); body=JSON.parse(raw) }
    const query = req.nextUrl.searchParams
    if ([...query.keys()].some(k => !['limit','offset'].includes(k))) return json({message:'Unsupported query'},400)
    const result = await backend(route + (query.size ? '?'+query.toString():''),session.bearer,body,req.headers.get('idempotency-key') ?? undefined)
    return json(result.data,result.status)
  } catch { return json({message:'Staff service unavailable; retry or sign in again'},503) }
}
