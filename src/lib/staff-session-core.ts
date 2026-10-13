import { randomBytes, createHash, timingSafeEqual } from 'node:crypto'
import fs from 'node:fs/promises'
import path from 'node:path'
export const STAFF_COOKIE = 'lp_staff_pilot'
export const IDLE_MS = 15 * 60 * 1000
export const ABSOLUTE_MS = 8 * 60 * 60 * 1000
export type StaffSession = { bearer: string; csrf: string; created: number; expires: number }
export class StaffSessionStore {
  constructor(private directory: string) {}
  private file(token: string) {
    if (!/^[A-Za-z0-9_-]{43}$/.test(token)) throw new Error('Invalid session')
    return path.join(this.directory, createHash('sha256').update(token).digest('hex') + '.json')
  }
  async create(bearer: string, now = Date.now()) {
    const token = randomBytes(32).toString('base64url')
    const session: StaffSession = { bearer, csrf: randomBytes(32).toString('base64url'), created: now, expires: now + ABSOLUTE_MS }
    await fs.mkdir(this.directory, { recursive: true, mode: 0o700 })
    await fs.writeFile(this.file(token), JSON.stringify(session), { flag: 'wx', mode: 0o600 })
    return { token, session }
  }
  async read(token: string, now = Date.now()): Promise<StaffSession | null> {
    try {
      const file = this.file(token), [raw, stat] = await Promise.all([fs.readFile(file, 'utf8'), fs.stat(file)])
      const session = JSON.parse(raw) as StaffSession
      if (!session.bearer || !session.csrf || !Number.isFinite(session.expires) || now >= session.expires || now - stat.mtimeMs >= IDLE_MS) { await this.remove(token); return null }
      // Touch an existing inode only: logout cannot be undone by a late atomic rename.
      await fs.utimes(file, new Date(now), new Date(now))
      return session
    } catch { return null }
  }
  async remove(token: string) { try { await fs.unlink(this.file(token)) } catch {} }
}
export function sameSecret(actual: string | null, expected: string) {
  if (!actual || Buffer.byteLength(actual) !== Buffer.byteLength(expected)) return false
  return timingSafeEqual(Buffer.from(actual), Buffer.from(expected))
}
export function staffBackendPath(parts: string[], method: string) {
  if (parts.length === 1 && parts[0] === 'jobs' && ['GET','POST'].includes(method)) return '/admin/lp/cockpit/jobs'
  if (parts[0] !== 'jobs' || !/^[A-Za-z0-9_-]{1,128}$/.test(parts[1] ?? '')) return null
  if (parts.length === 2 && method === 'GET') return '/admin/lp/cockpit/jobs/' + parts[1]
  if (parts.length === 3 && ((parts[2] === 'quote-drafts' && ['GET','POST'].includes(method)) || (['commands','quote-publications','proofs'].includes(parts[2]) && method === 'POST'))) return '/admin/lp/cockpit/jobs/' + parts[1] + '/' + parts[2]
  return null
}
