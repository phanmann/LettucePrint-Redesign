export type ReviewJob = {
  id: string; version: number; commercial_state: string; art_state: string; production_state: string
  dates: Record<string, string | null>
  quote: null | { id: string; revision: number; hash: string; currency: string; synthetic: boolean; terms: string; total_minor: number; dates: Record<string, string | null>; configuration: { engine: string; config: Record<string, unknown> } | null; lines: { description: string; quantity: number; unit_price_minor: number; discount_minor: number; tax_minor: number }[] }
  proof: null | { id: string; version: number; decision: string; quote_hash: string | null }
}
export type ReviewDecision = 'quote.approved' | 'quote.declined' | 'proof.approved' | 'proof.changes_requested'
export function decisionBody(job: ReviewJob, decision: ReviewDecision) {
  if (!job.quote) throw Error('No quote is available to review.')
  if (decision.startsWith('quote.')) return { expected_version: job.version, command: { type: 'quote.decide', revision_id: job.quote.id, revision_hash: job.quote.hash, decision: decision.split('.')[1] } }
  if (!job.proof || job.proof.quote_hash !== job.quote.hash) throw Error('An updated proof is required for this quote.')
  return { expected_version: job.version, command: { type: 'proof.decide', proof_id: job.proof.id, version: job.proof.version, decision: decision.split('.')[1] } }
}
export class ReviewError extends Error {
  constructor(readonly status: number) { super(status === 401 ? 'Please sign in again.' : status === 403 || status === 404 ? 'This review is unavailable for your account.' : status === 409 ? 'This review changed or the decision was already recorded. Reload before deciding again.' : 'Review service unavailable. Reload to check the latest status before retrying.') }
}
// Customer bearer stays in component memory only; no shared cart/SDK auth storage.
export function reviewClient(base: string, publishableKey: string, transport: typeof fetch = fetch) {
  const origin = new URL(base)
  if (!['http:', 'https:'].includes(origin.protocol) || origin.username || origin.password || origin.pathname !== '/' || origin.search || origin.hash) throw Error('Invalid review service configuration')
  async function request(path: string, bearer?: string, body?: unknown, key?: string) {
    const response = await transport(new URL(path, origin), { method: body === undefined ? 'GET' : 'POST', credentials: 'omit', cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(15000), headers: { 'x-publishable-api-key': publishableKey, ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}), ...(body === undefined ? {} : { 'Content-Type': 'application/json' }), ...(key ? { 'Idempotency-Key': key } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) })
    if (!response.ok) throw new ReviewError(response.status)
    return response
  }
  const jobPath = (id: string) => '/store/lp/jobs/' + encodeURIComponent(id)
  return {
    async login(email: string, password: string): Promise<string> { const result = await (await request('/auth/customer/emailpass', undefined, { email, password })).json(); if (typeof result.token !== 'string') throw new ReviewError(401); return result.token },
    async read(id: string, bearer: string): Promise<ReviewJob> { return (await (await request(jobPath(id), bearer)).json()).job },
    async decide(job: ReviewJob, bearer: string, decision: ReviewDecision, key: string): Promise<ReviewJob> { return (await (await request(jobPath(job.id) + '/decisions', bearer, decisionBody(job, decision), key)).json()).job },
    async proof(job: ReviewJob, bearer: string): Promise<Blob> { if (!job.proof) throw Error('No proof available'); const response = await request(jobPath(job.id) + '/proofs/' + encodeURIComponent(job.proof.id) + '/content', bearer); if (response.headers.get('content-type')?.split(';')[0] !== 'image/png') throw Error('Unsupported proof format'); return response.blob() },
  }
}
