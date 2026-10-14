'use client'
import { useEffect, useRef, useState } from 'react'
import { createCartId } from '@/lib/cart-id'
import { reviewClient, ReviewError, type ReviewDecision, type ReviewJob } from '@/lib/customer-review'
import styles from './review.module.css'
const money = (amount: number, currency: string) => new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(amount / 100)
const label = (text: string) => text.replaceAll('_', ' ')
export default function CustomerReview({ id, backend }: { id: string; backend?: string }) {
  const [token, setToken] = useState(''), [email, setEmail] = useState(''), [password, setPassword] = useState('')
  const [job, setJob] = useState<ReviewJob | null>(null), [busy, setBusy] = useState(false), [message, setMessage] = useState('')
  const [confirmed, setConfirmed] = useState(false), [proofConfirmed, setProofConfirmed] = useState(false), [proofLoaded, setProofLoaded] = useState(false)
  const [proofUrl, setProofUrl] = useState('')
  const lock = useRef(false)
  useEffect(() => () => { if (proofUrl) URL.revokeObjectURL(proofUrl) }, [proofUrl])
  function client() { return reviewClient(backend || process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL || 'http://localhost:9000', process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY || '') }
  function clearReview() { setJob(null); setConfirmed(false); setProofConfirmed(false); setProofLoaded(false); setProofUrl('') }
  async function load(bearer: string) { clearReview(); const current = await client().read(id, bearer); setJob(current) }
  async function run(task: () => Promise<void>) {
    if (lock.current) return
    lock.current = true; setBusy(true); setMessage('')
    try { await task() } catch (error) {
      clearReview()
      if (error instanceof ReviewError && error.status === 401) setToken('')
      setMessage(error instanceof Error ? error.message : 'Could not load review. Please reload.')
    } finally { lock.current = false; setBusy(false) }
  }
  async function decide(decision: ReviewDecision) {
    if (!job) return
    const snapshot = job
    await run(async () => {
      // A failed/ambiguous request clears the review; no automatic mutation replay.
      await client().decide(snapshot, token, decision, createCartId())
      await load(token)
      setMessage('Your decision was recorded. The latest review is shown below.')
    })
  }
  return <main className={styles.main}>
    <h1>Review your quote &amp; proof</h1>
    <p className={styles.notice}>Synthetic rehearsal only. This is not a customer offer, invoice, tax calculation or payment request.</p>
    <p className={styles.status} role="status" aria-live="polite">{busy ? 'Working…' : message}</p>
    {!token ? <section><h2>Customer sign in</h2><p>Use your rehearsal customer account. Staff accounts cannot approve on your behalf. Reloading this pilot requires signing in again.</p><form onSubmit={event => { event.preventDefault(); void run(async () => { let bearer: string; try { bearer = await client().login(email, password) } finally { setPassword('') } setToken(bearer); await load(bearer) }) }}>
      <label>Email<input type="email" autoComplete="username" required value={email} onChange={event => setEmail(event.target.value)} /></label>
      <label>Password<input type="password" autoComplete="current-password" required value={password} onChange={event => setPassword(event.target.value)} /></label>
      <button className={styles.primary} disabled={busy}>Sign in</button>
    </form></section> : <>
      <div className={styles.actions}><button disabled={busy} onClick={() => void run(() => load(token))}>Reload review</button><button disabled={busy} onClick={() => { setToken(''); setPassword(''); clearReview(); setMessage('Signed out of this review.') }}>Sign out</button></div>
      {job && <>
        <section><h2>Current status</h2><dl><dt>Quote</dt><dd>{label(job.commercial_state)}</dd><dt>Artwork</dt><dd>{label(job.art_state)}</dd><dt>Production</dt><dd>{label(job.production_state)}</dd></dl></section>
        <section><h2>Quote{job.quote ? ` · revision ${job.quote.revision}` : ''}</h2>{!job.quote ? <p>Your quote is not ready yet.</p> : <>
          <ul>{job.quote.lines.map((line, index) => <li key={index}>{line.description} — {line.quantity} × {money(line.unit_price_minor, job.quote!.currency)}; discount {money(line.discount_minor, job.quote!.currency)}; fixture tax {money(line.tax_minor, job.quote!.currency)}</li>)}</ul>
          <p><strong>Total: {money(job.quote.total_minor, job.quote.currency)}</strong></p>
          {job.quote.configuration && <><h3>Print specifications</h3><dl>{Object.entries(job.quote.configuration.config).map(([key, value]) => <div key={key}><dt>{label(key)}</dt><dd>{typeof value === 'object' ? JSON.stringify(value) : String(value)}</dd></div>)}</dl></>}
          <h3>Dates</h3><dl>{Object.entries(job.quote.dates).map(([key, value]) => <div key={key}><dt>{label(key)}</dt><dd>{value || 'Not set'}</dd></div>)}</dl>
          <h3>Terms</h3><p>{job.quote.terms}</p>
          <label className={styles.confirm}><input type="checkbox" checked={confirmed} disabled={busy} onChange={event => setConfirmed(event.target.checked)} />I have reviewed this revision, specifications, dates, total and terms.</label>
          <div className={styles.actions}><button className={styles.primary} disabled={busy || !confirmed || job.commercial_state !== 'sent'} onClick={() => void decide('quote.approved')}>Approve quote</button><button disabled={busy || !confirmed || job.commercial_state !== 'sent'} onClick={() => void decide('quote.declined')}>Decline quote</button></div>
        </>}</section>
        <section><h2>Artwork proof{job.proof ? ` · version ${job.proof.version}` : ''}</h2>{!job.proof ? <p>Your proof is not ready yet.</p> : job.proof.quote_hash !== job.quote?.hash ? <p>The quote changed. An updated proof is required before you can decide.</p> : <>
          <p>Decision: {label(job.proof.decision)}. This rehearsal uses a harmless one-pixel image, not production artwork.</p>
          <button disabled={busy} onClick={() => void run(async () => { setProofLoaded(false); setProofConfirmed(false); const blob = await client().proof(job, token); setProofUrl(URL.createObjectURL(blob)) })}>View proof</button>
          {/* Authenticated bytes only; no public or signed provider URL. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {proofUrl && <img className={styles.proof} src={proofUrl} alt={`Synthetic artwork proof version ${job.proof.version}`} onLoad={() => setProofLoaded(true)} onError={() => { setProofLoaded(false); setMessage('Proof could not be displayed. Reload before deciding.') }} />}
          <label className={styles.confirm}><input type="checkbox" checked={proofConfirmed} disabled={busy || !proofLoaded} onChange={event => setProofConfirmed(event.target.checked)} />I have reviewed this proof for the current quote.</label>
          <div className={styles.actions}><button className={styles.primary} disabled={busy || !proofLoaded || !proofConfirmed || job.proof.decision !== 'pending'} onClick={() => void decide('proof.approved')}>Approve proof</button><button disabled={busy || !proofLoaded || !proofConfirmed || job.proof.decision !== 'pending'} onClick={() => void decide('proof.changes_requested')}>Request changes</button></div>
        </>}</section>
      </>}
    </>}
  </main>
}
