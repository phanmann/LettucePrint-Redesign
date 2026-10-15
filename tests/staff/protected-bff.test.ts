import test from 'node:test'
import assert from 'node:assert/strict'
import {generateKeyPairSync,verify,createHash} from 'node:crypto'
import {NextRequest} from 'next/server'
import {protectedStaffBff} from '../../src/lib/staff-protected-bff'
import {STAFF_BACKEND,STAFF_PROJECT} from '../../src/lib/staff-protected-config'
const {privateKey,publicKey}=generateKeyPairSync('ed25519'),origin='https://synthetic-exact.vercel.app'
const env={NODE_ENV:'production',VERCEL:'1',VERCEL_ENV:'preview',VERCEL_PROJECT_ID:STAFF_PROJECT,VERCEL_DEPLOYMENT_ID:'dpl_syntheticOne',VERCEL_URL:'synthetic-exact.vercel.app',LP_STAFF_MEDUSA_URL:STAFF_BACKEND,LP_STAFF_STAGING_PILOT:'true',LP_PROTECTED_SESSION_KEY_ID:'ps_syntheticOne',LP_PROTECTED_SESSION_PRIVATE_KEY:privateKey.export({type:'pkcs8',format:'pem'}).toString()}
test('protected BFF signs exact bytes, strips session from JSON, sets secure cookie, and rejects unsafe requests',async()=>{
 const old={...process.env},originalFetch=globalThis.fetch;Object.assign(process.env,env);delete process.env.LP_STAFF_ORIGIN;delete process.env.LP_STAFF_LOCAL_PILOT
 let calls=0;let operation='';const session='a'.repeat(43),csrf='b'.repeat(43)
 globalThis.fetch=async(url,init)=>{calls++;assert.equal(url,STAFF_BACKEND+'/lp-internal/staff-session/v1');assert.equal(init?.redirect,'error');const headers=new Headers(init?.headers),e=JSON.parse(Buffer.from(headers.get('x-lp-envelope')!,'base64url').toString());operation=e.operation;assert.equal(e.deployment,env.VERCEL_DEPLOYMENT_ID);assert.equal(e.bodyHash,createHash('sha256').update(init?.body as Buffer).digest('hex'));assert.ok(verify(null,Buffer.from(JSON.stringify(['version','keyId','deployment','audience','issuedAt','nonce','operation','bodyHash'].map(k=>e[k]))),publicKey,Buffer.from(headers.get('x-lp-signature')!,'hex')));return Response.json(operation==='login'?{session,csrf,user:{role:'staff'}}:{ok:true})}
 const request=(path:string,method='GET',body?:unknown,headers={})=>new NextRequest(origin+'/staff/api/'+path,{method,headers:{origin,...headers},...(body?{body:JSON.stringify(body)}:{})})
 try{
  const login=await protectedStaffBff(request('session','POST',{email:'synthetic@example.invalid',password:'disposable'}),['session']);assert.equal(login.status,200);assert.deepEqual(await login.json(),{csrf,user:{role:'staff'}});const cookie=login.headers.get('set-cookie')!;for(const flag of ['HttpOnly','Secure','SameSite=strict','Path=/staff'])assert.ok(cookie.includes(flag));assert.equal(operation,'login')
  const n=calls
  assert.equal((await protectedStaffBff(request('session','POST',{email:'x',password:'x'},{origin:'https://evil.invalid'}),['session'])).status,403)
  assert.equal((await protectedStaffBff(request('admin/users','GET',undefined,{cookie:'lp_staff_pilot='+session}),['admin','users'])).status,404)
  assert.equal((await protectedStaffBff(request('jobs?fields=*','GET',undefined,{cookie:'lp_staff_pilot='+session}),['jobs'])).status,400)
  assert.equal((await protectedStaffBff(new NextRequest('https://alias.vercel.app/staff/api/session'),['session'])).status,404)
  assert.equal(calls,n)
  const logout=await protectedStaffBff(request('session','DELETE',undefined,{cookie:'lp_staff_pilot='+session,'x-lp-csrf':csrf}),['session']);assert.equal(logout.status,200);assert.ok(logout.headers.get('set-cookie')!.includes('Max-Age=0'));assert.equal(operation,'logout')
  process.env.VERCEL_ENV='production';assert.equal((await protectedStaffBff(request('session'),['session'])).status,404)
 }finally{globalThis.fetch=originalFetch;for(const key of Object.keys(process.env))if(!(key in old))delete process.env[key];Object.assign(process.env,old)}
})

for(const scenario of [
 {name:'native outage mapped to 503',status:503,expected:503},
 {name:'transport rejection',reject:true,expected:503},
 {name:'genuine credential 401',status:401,expected:401},
])test('login cookie handling: '+scenario.name,async()=>{
 const old={...process.env},originalFetch=globalThis.fetch
 Object.assign(process.env,env);delete process.env.LP_STAFF_ORIGIN;delete process.env.LP_STAFF_LOCAL_PILOT
 let calls=0
 globalThis.fetch=async(_url,init)=>{
  calls++
  assert.equal(JSON.parse(Buffer.from(new Headers(init?.headers).get('x-lp-envelope')!,'base64url').toString()).operation,'login')
  assert.equal(JSON.parse(String(init?.body)).previousSession,'a'.repeat(43))
  if(scenario.reject)throw Error('synthetic rejection')
  return Response.json({message:'Sign-in unavailable or denied'},{status:scenario.status})
 }
 try{
  // Go through the production delegation, not only the protected helper.
  const {staffBff}=await import('../../src/lib/staff-bff')
  const response=await staffBff(new NextRequest(origin+'/staff/api/session',{method:'POST',headers:{origin,cookie:'lp_staff_pilot='+'a'.repeat(43)},body:JSON.stringify({email:'qa@synthetic.invalid',password:'synthetic'})}),['session'])
  assert.equal(response.status,scenario.expected);assert.equal(calls,1)
  if(scenario.expected===401){
   const cookie=response.headers.get('set-cookie')!
   for(const flag of ['Max-Age=0','HttpOnly','Secure','SameSite=strict','Path=/staff'])assert.ok(cookie.includes(flag))
  }else assert.equal(response.headers.get('set-cookie'),null)
 }finally{globalThis.fetch=originalFetch;for(const key of Object.keys(process.env))if(!(key in old))delete process.env[key];Object.assign(process.env,old)}
})
