import assert from 'node:assert/strict'
import { Pool } from 'pg'
import { PostgresStaffSessionStore, STAFF_SESSION_SCHEMA } from '../../src/lib/staff-session-postgres'
async function main() {
 const pool = new Pool({connectionString:process.env.LP_STAFF_SESSION_DATABASE_URL})
 const store = new PostgresStaffSessionStore(pool,process.env.LP_STAFF_SESSION_ENCRYPTION_KEY!)
 try {
 if(process.env.PROOF_PHASE==='read') {
   assert.equal((await store.read(process.env.PROOF_TOKEN!))?.bearer,'restart-proof')
   await store.remove(process.env.PROOF_TOKEN!)
   assert.equal(await store.read(process.env.PROOF_TOKEN!),null)
   console.log('restart persistence and revocation PASS'); return
 }
 await pool.query(STAFF_SESSION_SCHEMA);await pool.query(STAFF_SESSION_SCHEMA)
 const first=await store.create('synthetic-secret')
 const rows=await pool.query('SELECT * FROM lp_staff_session')
 assert.ok(!JSON.stringify(rows.rows).includes(first.token));assert.ok(!JSON.stringify(rows.rows).includes('synthetic-secret'))
 const replica=new PostgresStaffSessionStore(pool,process.env.LP_STAFF_SESSION_ENCRYPTION_KEY!)
 assert.equal((await replica.read(first.token))?.bearer,'synthetic-secret')
 const rotated=await replica.create('new-secret',first.token)
 assert.equal(await store.read(first.token),null);assert.notEqual(first.session.csrf,rotated.session.csrf)
 await Promise.all([store.read(rotated.token),replica.remove(rotated.token)])
 assert.equal(await store.read(rotated.token),null)
 const idle=await store.create('idle');await pool.query("UPDATE lp_staff_session SET touched_at=clock_timestamp()-interval '16 minutes'")
 assert.equal(await replica.read(idle.token),null)
 const idleRows=await pool.query('SELECT count(*) FROM lp_staff_session');assert.equal(idleRows.rows[0].count,'1')
 await store.prune();assert.equal((await pool.query('SELECT count(*) FROM lp_staff_session')).rows[0].count,'0')
 const expired=await store.create('expired');await pool.query("UPDATE lp_staff_session SET expires_at=clock_timestamp()-interval '1 second'")
 assert.equal(await replica.read(expired.token),null)
 const limited=await Promise.all(Array.from({length:30},(_,i)=>(i%2?store:replica).limited('shared-login',20)))
 assert.equal(limited.filter(Boolean).length,10)
 await pool.query("UPDATE lp_staff_rate_limit SET until_at=clock_timestamp()-interval '1 second'")
 assert.equal(await replica.limited('shared-login',20),false)
 const tampered=await store.create('secret');await pool.query("UPDATE lp_staff_session SET payload='invalid'")
 assert.equal(await replica.read(tampered.token),null)
 assert.equal(await store.read('../../bad'),null)
 const restart=await store.create('restart-proof')
 // IPC-like private stdout consumed by runner, never logged to shared output.
 await pool.end()
 await assert.rejects(()=>store.read(restart.token))
 console.log(JSON.stringify({token:restart.token}))
 }finally{if(!pool.ended)await pool.end()}
}
main().catch(()=>{console.error('Session proof failed');process.exitCode=1})
