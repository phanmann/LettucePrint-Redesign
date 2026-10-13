import { test } from 'node:test'
import assert from 'node:assert/strict'
import { decisionBody, reviewClient, ReviewError, type ReviewJob } from '../src/lib/customer-review'
const job: ReviewJob = { id:'job_synthetic_review', version:7, commercial_state:'sent', art_state:'proof_sent', production_state:'not_started', dates:{}, quote:{ id:'quote_2', revision:2, hash:'a'.repeat(64), currency:'usd', synthetic:true, terms:'Synthetic only', total_minor:7621, dates:{}, configuration:null, lines:[] }, proof:{ id:'proof_2', version:2, decision:'pending', quote_hash:'a'.repeat(64) } }
test('decision binds displayed revision/version, without price or customer claims', () => {
  assert.deepEqual(decisionBody(job,'quote.approved'), {expected_version:7,command:{type:'quote.decide',revision_id:'quote_2',revision_hash:'a'.repeat(64),decision:'approved'}})
  assert.deepEqual(decisionBody(job,'proof.changes_requested'), {expected_version:7,command:{type:'proof.decide',proof_id:'proof_2',version:2,decision:'changes_requested'}})
  assert.throws(()=>decisionBody({...job,proof:{...job.proof!,quote_hash:'b'.repeat(64)}},'proof.approved'), /updated proof/)
  assert.throws(()=>decisionBody({...job,quote:null},'quote.approved'), /No quote/)
})
test('customer login, reads and decisions omit browser cookies and preserve exact request key', async () => {
  const calls:{url:string;init:RequestInit}[]=[]
  const transport:typeof fetch=async (url,init)=>{calls.push({url:String(url),init:init!});return Response.json(calls.length===1?{token:'synthetic-bearer'}:{job})}
  const client=reviewClient('http://localhost:9000','synthetic-publishable',transport)
  const bearer=await client.login('synthetic@example.invalid','synthetic-only')
  await client.read(job.id,bearer)
  await client.decide(job,bearer,'quote.declined','exact-request-1')
  assert.equal(calls[0].url,'http://localhost:9000/auth/customer/emailpass')
  for(const call of calls){assert.equal(call.init.credentials,'omit');assert.equal(call.init.cache,'no-store');assert.equal(call.init.redirect,'error')}
  const headers=calls[2].init.headers as Record<string,string>
  assert.equal(headers.Authorization,'Bearer synthetic-bearer');assert.equal(headers['Idempotency-Key'],'exact-request-1')
  assert.equal(headers['x-publishable-api-key'],'synthetic-publishable')
  assert.deepEqual(JSON.parse(calls[2].init.body as string),decisionBody(job,'quote.declined'))
})
test('conflict and authorization failures are surfaced once, never automatically retried', async () => {
  for(const status of [401,403,404,409,503]){
    let requests=0
    const client=reviewClient('http://localhost:9000','fixture',async()=>{requests++;return new Response('private backend details',{status})})
    await assert.rejects(client.decide(job,'fixture','quote.approved','request-key'),error=>error instanceof ReviewError && error.status===status && !error.message.includes('private backend'))
    assert.equal(requests,1)
  }
})
test('proof bytes require authenticated endpoint and PNG content, not public provider URLs', async () => {
  let called=''
  const client=reviewClient('http://localhost:9000','fixture',async(url,init)=>{called=String(url);assert.equal((init!.headers as Record<string,string>).Authorization,'Bearer fixture');return new Response(new Uint8Array([137,80,78,71]),{headers:{'content-type':'image/png'}})})
  assert.equal((await client.proof(job,'fixture')).size,4)
  assert.equal(called,'http://localhost:9000/store/lp/jobs/job_synthetic_review/proofs/proof_2/content')
  const invalid=reviewClient('http://localhost:9000','fixture',async()=>new Response('<html>',{headers:{'content-type':'text/html'}}))
  await assert.rejects(invalid.proof(job,'fixture'),/Unsupported proof/)
})
test('backend URL cannot contain credentials, paths or unsupported schemes',()=>{
  for(const url of ['https://user:secret@example.invalid','https://example.invalid/path','file:///tmp/data','https://example.invalid/?key=value']) assert.throws(()=>reviewClient(url,'fixture'))
})
