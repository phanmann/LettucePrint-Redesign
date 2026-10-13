'use client'
import { useCallback, useEffect, useState } from 'react'
import styles from './staff.module.css'
import { createCartId as createRequestId } from '@/lib/cart-id'
type Job = { id:string; version:number; owner_admin_id:string; commercial_state:string; art_state:string; production_state:string; dates:{production_due:string|null;customer_due:string|null} }
type Quote = { id:string; total_minor:number; hash:string }
type User = {user_id:string;role:string}
export default function StaffPilot() {
  const [user,setUser]=useState<User|null>(null), [csrf,setCsrf]=useState(''), [jobs,setJobs]=useState<Job[]>([]), [selected,setSelected]=useState<Job|null>(null), [draft,setDraft]=useState<Quote|null>(null)
  const [email,setEmail]=useState(''), [password,setPassword]=useState(''), [customer,setCustomer]=useState('cus_synthetic_quote'), [quantity,setQuantity]=useState(100)
  const [customerDue,setCustomerDue]=useState(''), [productionDue,setProductionDue]=useState(''), [message,setMessage]=useState(''), [busy,setBusy]=useState(false), [loaded,setLoaded]=useState(false)
  const api=useCallback(async (route:string,method='GET',body?:unknown,requestCsrf=csrf) => {
    const response=await fetch('/staff/api/'+route,{method,credentials:'same-origin',cache:'no-store',headers:{...(body?{'Content-Type':'application/json'}:{}),...(method!=='GET'?{'X-LP-CSRF':requestCsrf,'Idempotency-Key':createRequestId()}:{})},body:body?JSON.stringify(body):undefined})
    const data=await response.json()
    if (!response.ok) { if(response.status===401){setUser(null);setSelected(null);setJobs([]);setDraft(null)} throw Error(data.message||'Request failed') }
    return data
  },[csrf])
  const refresh=useCallback(async()=>{const data=await api('jobs');setJobs(data.jobs);return data.jobs as Job[]},[api])
  useEffect(()=>{let live=true;fetch('/staff/api/session',{credentials:'same-origin',cache:'no-store'}).then(async response=>{if(response.ok){const data=await response.json();if(live){setUser(data.user);setCsrf(data.csrf)}}}).catch(()=>{if(live)setMessage('Staff service unavailable')}).finally(()=>{if(live)setLoaded(true)});return()=>{live=false}},[])
  useEffect(()=>{if(user)refresh().catch(error=>setMessage(error.message))},[user,refresh])
  async function run(fn:()=>Promise<void>) {setBusy(true);setMessage('');try{await fn()}catch(error){setMessage(error instanceof Error?error.message:'Request failed')}finally{setBusy(false)}}
  async function login(event:React.FormEvent){event.preventDefault();await run(async()=>{const result=await api('session','POST',{email,password});setPassword('');setCsrf(result.csrf);setUser(result.user);setMessage('Signed in')})}
  async function choose(job:Job){await run(async()=>{const data=await api('jobs/'+job.id);setSelected(data.job);setCustomerDue(data.job.dates.customer_due||'');setProductionDue(data.job.dates.production_due||'');const candidates=await api('jobs/'+job.id+'/quote-drafts');setDraft(candidates.drafts.at(-1)?.quote??null)})}
  async function updatedJob(id:string){const data=await api('jobs/'+id);setSelected(data.job);await refresh()}
  return <main className={styles.main}>
    <header className={styles.header}><div><p className={styles.eyebrow}>LETTUCE PRINT · STAFF</p><h1>Job workspace</h1><p>Synthetic rehearsal. No customer sends or payments.</p></div>{user&&<div className={styles.account}><span>{user.role}</span><button disabled={busy} onClick={()=>run(async()=>{await api('session','DELETE');setUser(null);setJobs([]);setSelected(null);setDraft(null);setCsrf('');setMessage('Signed out')})}>Sign out</button></div>}</header>
    <p className={styles.status} role="status" aria-live="polite">{busy?'Working…':message}</p>
    {!loaded?<p>Checking session…</p>:!user?<section className={styles.login}><h2>Staff sign in</h2><form onSubmit={login}><label>Email<input type="email" autoComplete="username" required value={email} onChange={e=>setEmail(e.target.value)} /></label><label>Password<input type="password" autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)} /></label><button className={styles.primary} disabled={busy}>Sign in</button></form></section>:<div className={styles.grid}>
      <section className={styles.panel}><div className={styles.row}><h2>Your Jobs</h2><button disabled={busy} onClick={()=>run(async()=>{await refresh()})}>Refresh</button></div>
        {jobs.length===0&&<p>No assigned Jobs yet. Create a synthetic draft to begin.</p>}
        <ul className={styles.jobs}>{jobs.map(job=><li key={job.id}><button aria-pressed={selected?.id===job.id} disabled={busy} onClick={()=>choose(job)}><strong>Job {job.id.slice(-8)}</strong><span>{job.commercial_state.replaceAll('_',' ')} · {job.production_state.replaceAll('_',' ')}</span><small>Customer due: {job.dates.customer_due??'Not set'}</small></button></li>)}</ul>
        <h3>Create synthetic Job</h3><form onSubmit={e=>{e.preventDefault();run(async()=>{const data=await api('jobs','POST',{customer_id:customer,contact_ids:[customer==='cus_synthetic_quote'?'contact_synthetic_quote':'contact_synthetic_other'],origin:'staff_email',dates:{production_due:null,customer_due:null,invoice_date:null,payment_due:null}});setSelected(data.job);setDraft(null);setCustomerDue('');setProductionDue('');await refresh();setMessage('Job created and assigned to you')})}}><label>Demo customer<select value={customer} onChange={e=>setCustomer(e.target.value)}><option value="cus_synthetic_quote">Quote rehearsal customer</option><option value="cus_synthetic_other">Alternate rehearsal customer</option></select></label><button disabled={busy}>Create Job</button></form>
      </section>
      <section className={styles.panel}>{!selected?<><h2>Select a Job</h2><p>Review its dates and approval status, then prepare a quote.</p></>:<>
        <h2>Job {selected.id.slice(-8)}</h2><dl className={styles.states}><div><dt>Quote</dt><dd>{selected.commercial_state.replaceAll('_',' ')}</dd></div><div><dt>Artwork</dt><dd>{selected.art_state.replaceAll('_',' ')}</dd></div><div><dt>Production</dt><dd>{selected.production_state.replaceAll('_',' ')}</dd></div></dl>
        <h3>Standard sticker draft</h3><p>2 × 2 inch, standard material, matte finish. The server calculates the price.</p>
        <form onSubmit={e=>{e.preventDefault();run(async()=>{const result=await api('jobs/'+selected.id+'/quote-drafts','POST',{expected_version:selected.version,engine:'sticker',config:{widthIn:2,heightIn:2,quantity,material:'standard',finish:'matte',rush:'standard'},dates:{production_due:productionDue||null,customer_due:customerDue||null,invoice_date:null,payment_due:null}});setDraft(result.draft);await updatedJob(selected.id);setMessage('Draft saved. It is not visible to the customer until published.')})}}>
          <label>Printed quantity<input type="number" min="1" step="1" required value={quantity} onChange={e=>setQuantity(Number(e.target.value))} /></label>
          <div className={styles.dates}><label>Production delivery date<input type="date" value={productionDue} onChange={e=>setProductionDue(e.target.value)} /></label><label>Customer in-hands date<input type="date" value={customerDue} onChange={e=>setCustomerDue(e.target.value)} /></label></div>
          <button disabled={busy}>Calculate & save draft</button>
        </form>
        {draft&&<div className={styles.quote}><strong>Draft total: {(draft.total_minor/100).toLocaleString('en-US',{style:'currency',currency:'USD'})}</strong><p>Includes synthetic fixture tax. Not a payable customer offer.</p><button disabled={busy} onClick={()=>run(async()=>{await api('jobs/'+selected.id+'/quote-publications','POST',{expected_version:selected.version,draft_id:draft.id});await updatedJob(selected.id);setMessage('Quote published for authenticated customer review. No message sent.')})}>Publish saved draft</button></div>}
        <h3>Proof & production</h3><p>Customers approve their quote and proof separately. Staff cannot approve on their behalf.</p><div className={styles.actions}><button disabled={busy} onClick={()=>run(async()=>{await api('jobs/'+selected.id+'/proofs','POST',{expected_version:selected.version,fixture:'synthetic-png-v1'});await updatedJob(selected.id);setMessage('Synthetic proof published for customer review')})}>Publish synthetic proof</button><button disabled={busy} onClick={()=>run(async()=>{await api('jobs/'+selected.id+'/commands','POST',{expected_version:selected.version,command:{type:'production.start'}});await updatedJob(selected.id);setMessage('Production started')})}>Start approved production</button></div>
      </>}</section>
    </div>}
  </main>
}
