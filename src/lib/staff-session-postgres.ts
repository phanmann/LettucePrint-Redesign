import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto'
import { Pool } from 'pg'
import { ABSOLUTE_MS, IDLE_MS, type StaffSession } from './staff-session-core'

// Explicit migration; the runtime role needs DML only, never schema privileges.
export const STAFF_SESSION_SCHEMA = `
CREATE TABLE IF NOT EXISTS lp_staff_session (
 token_hash text PRIMARY KEY, payload text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 expires_at timestamptz NOT NULL, touched_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX IF NOT EXISTS lp_staff_session_expiry ON lp_staff_session(expires_at);
CREATE TABLE IF NOT EXISTS lp_staff_rate_limit (
 key_hash text PRIMARY KEY, count integer NOT NULL, until_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS lp_staff_rate_expiry ON lp_staff_rate_limit(until_at);`
const hash = (value: string) => createHash('sha256').update(value).digest('hex')
const valid = (token: string) => /^[A-Za-z0-9_-]{43}$/.test(token)
export class PostgresStaffSessionStore {
  private key: Buffer
  constructor(readonly pool: Pool, encryptionKey: string) {
    if (!/^[a-fA-F0-9]{64}$/.test(encryptionKey)) throw new Error('Staff session encryption key required')
    this.key = Buffer.from(encryptionKey, 'hex')
  }
  private encrypt(session: StaffSession, id: string) {
    const iv = randomBytes(12), cipher = createCipheriv('aes-256-gcm', this.key, iv)
    cipher.setAAD(Buffer.from(id))
    const ciphertext = Buffer.concat([cipher.update(JSON.stringify(session), 'utf8'), cipher.final()])
    return Buffer.concat([iv, cipher.getAuthTag(), ciphertext]).toString('base64')
  }
  private decrypt(payload: string, id: string): StaffSession {
    const bytes = Buffer.from(payload, 'base64'), decipher = createDecipheriv('aes-256-gcm', this.key, bytes.subarray(0, 12))
    decipher.setAAD(Buffer.from(id)); decipher.setAuthTag(bytes.subarray(12, 28))
    return JSON.parse(Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]).toString('utf8'))
  }
  async create(bearer: string, previous?: string) {
    const token = randomBytes(32).toString('base64url'), id = hash(token)
    const now = Date.now(), session: StaffSession = { bearer, csrf: randomBytes(32).toString('base64url'), created: now, expires: now + ABSOLUTE_MS }
    const client = await this.pool.connect()
    try {
      await client.query('BEGIN')
      if (previous && valid(previous)) await client.query('DELETE FROM lp_staff_session WHERE token_hash=$1', [hash(previous)])
      await client.query(`INSERT INTO lp_staff_session(token_hash,payload,expires_at) VALUES($1,$2,clock_timestamp()+$3::double precision*interval '1 millisecond')`, [id, this.encrypt(session, id), ABSOLUTE_MS])
      await client.query('COMMIT')
      return { token, session }
    } catch (error) { await client.query('ROLLBACK'); throw error } finally { client.release() }
  }
  async read(token: string): Promise<StaffSession | null> {
    if (!valid(token)) return null
    const id = hash(token)
    // Atomic touch never inserts: a concurrent logout cannot resurrect a session.
    const result = await this.pool.query(`UPDATE lp_staff_session SET touched_at=clock_timestamp()
      WHERE token_hash=$1 AND expires_at>clock_timestamp()
      AND touched_at>clock_timestamp()-$2::double precision*interval '1 millisecond' RETURNING payload`, [id, IDLE_MS])
    if (!result.rowCount) return null
    try { return this.decrypt(result.rows[0].payload, id) }
    catch { await this.remove(token); return null }
  }
  async remove(token: string) {
    if (valid(token)) await this.pool.query('DELETE FROM lp_staff_session WHERE token_hash=$1', [hash(token)])
  }
  async limited(key: string, max: number) {
    const result = await this.pool.query(`INSERT INTO lp_staff_rate_limit(key_hash,count,until_at)
      VALUES($1,1,clock_timestamp()+interval '1 minute') ON CONFLICT(key_hash) DO UPDATE SET
      count=CASE WHEN lp_staff_rate_limit.until_at<=clock_timestamp() THEN 1 ELSE lp_staff_rate_limit.count+1 END,
      until_at=CASE WHEN lp_staff_rate_limit.until_at<=clock_timestamp() THEN clock_timestamp()+interval '1 minute' ELSE lp_staff_rate_limit.until_at END RETURNING count`, [hash(key)])
    return result.rows[0].count > max
  }
  async prune() {
    await this.pool.query(`DELETE FROM lp_staff_session WHERE expires_at<=clock_timestamp() OR touched_at<=clock_timestamp()-$1::double precision*interval '1 millisecond'`, [IDLE_MS])
    await this.pool.query('DELETE FROM lp_staff_rate_limit WHERE until_at<=clock_timestamp()')
  }
}
export function configuredStaffStore() {
  const url = process.env.LP_STAFF_SESSION_DATABASE_URL
  if (!url) throw new Error('Shared staff session database required')
  const key = process.env.LP_STAFF_SESSION_ENCRYPTION_KEY ?? ''
  if (!/^[a-fA-F0-9]{64}$/.test(key)) throw new Error('Staff session encryption key required')
  const pool = new Pool({ connectionString: url, max: 3, connectionTimeoutMillis: 3000, idleTimeoutMillis: 10000, statement_timeout: 5000 })
  // Do not emit connection details or fail the process for an idle connection error.
  pool.on('error', () => {})
  return new PostgresStaffSessionStore(pool, key)
}
