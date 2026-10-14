import 'server-only'
import { createHash, randomBytes, sign } from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'
import { ABSOLUTE_MS, STAFF_COOKIE, staffBackendPath } from './staff-session-core'
import { protectedStaffConfig } from './staff-protected-config'
const json=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{'Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'}})
const cookie={httpOnly:true,secure:true,sameSite:'strict' as const,path:'/staff'}
function forget(response:NextResponse){response.cookies.set(STAFF_COOKIE,'',{...cookie,maxAge:0});return response}
export async function protectedStaffBff(req:NextRequest,parts:string[]) {
 const config=protectedStaffConfig()
 if(!config||req.nextUrl.origin!==config.origin)return json({message:'Not found'},404)
 try {
  if(!['GET','POST','DELETE'].includes(req.method))return json({message:'Method not allowed'},405)
  if(req.method!=='GET'&&(req.headers.get('origin')!==config.origin||(req.headers.get('sec-fetch-site')&&req.headers.get('sec-fetch-site')!=='same-origin')))return json({message:'Same-origin request required'},403)
  const query=req.nextUrl.searchParams
  if([...query.keys()].some(k=>!['limit','offset'].includes(k))||[...query.keys()].some(k=>query.getAll(k).length!==1))return json({message:'Unsupported query'},400)
  const session=req.cookies.get(STAFF_COOKIE)?.value,csrf=req.headers.get('x-lp-csrf')??''
  const isSession=parts.length===1&&parts[0]==='session'
  let operation:string,input:Record<string,unknown>
  if(isSession&&req.method==='POST'){
   const raw=await boundedText(req,2048),login=JSON.parse(raw)
   if(!login||Array.isArray(login)||Object.keys(login).some(k=>!['email','password'].includes(k)))return json({message:'Invalid login'},400)
   operation='login';input={...login,...(session?{previousSession:session}:{})}
  } else {
   if(!session||!/^[A-Za-z0-9_-]{43}$/.test(session))return forget(json({message:'Sign in required'},401))
   input={session,...(req.method==='GET'?{}:{csrf})}
   if(isSession)operation=req.method==='DELETE'?'logout':'session.read'
   else {
    if(!staffBackendPath(parts,req.method))return json({message:'Not found'},404)
    if(parts.length===1){operation=req.method==='GET'?'jobs.list':'jobs.create';if(req.method==='GET'){for(const key of ['limit','offset'])if(query.has(key)){if(!/^(0|[1-9][0-9]*)$/.test(query.get(key)!))return json({message:'Invalid pagination'},400);input[key]=Number(query.get(key))}}}
    else {input.jobId=parts[1];operation=parts.length===2?'jobs.read':parts[2]==='commands'?'jobs.command':parts[2]==='proofs'?'proof.publish':parts[2]==='quote-publications'?'quote.publish':req.method==='GET'?'quote.list':'quote.draft'}
    if(req.method==='POST'){input.input=JSON.parse(await boundedText(req,32768));if(parts.length>1)input.idempotencyKey=req.headers.get('idempotency-key')??''}
   }
  }
  if(query.size&&operation!=='jobs.list')return json({message:'Unsupported query'},400)
  const body=Buffer.from(JSON.stringify(input))
  if(body.length>32768)return json({message:'Request too large'},413)
  const e={version:1,keyId:config.keyId,deployment:config.deployment,audience:config.audience,issuedAt:Math.floor(Date.now()/1000),nonce:randomBytes(32).toString('hex'),operation,bodyHash:createHash('sha256').update(body).digest('hex')}
  const bytes=Buffer.from(JSON.stringify([e.version,e.keyId,e.deployment,e.audience,e.issuedAt,e.nonce,e.operation,e.bodyHash]))
  const response=await fetch(config.backend+'/lp-internal/staff-session/v1',{method:'POST',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(25000),headers:{'content-type':'application/json','x-lp-envelope':Buffer.from(JSON.stringify(e)).toString('base64url'),'x-lp-signature':sign(null,bytes,config.privateKey).toString('hex')},body})
  const data=JSON.parse(await boundedResponse(response,1048576))
  if(operation==='login'&&response.status===200){
   if(!/^[A-Za-z0-9_-]{43}$/.test(data.session)||!/^[A-Za-z0-9_-]{43}$/.test(data.csrf))throw Error('Invalid session response')
   const out=json({user:data.user,csrf:data.csrf});out.cookies.set(STAFF_COOKIE,data.session,{...cookie,maxAge:ABSOLUTE_MS/1000});return out
  }
  if(response.status===401||operation==='logout'&&response.ok)return forget(json(data,response.status))
  return json(data,response.status)
 }catch{return json({message:'Staff service unavailable'},503)}
}
async function boundedResponse(response:Response,max:number){const reader=response.body?.getReader();if(!reader)return '';let size=0;const chunks:Uint8Array[]=[];try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>max)throw Error('Too large');chunks.push(value)}}finally{await reader.cancel()}return Buffer.concat(chunks).toString('utf8')}
async function boundedText(req:NextRequest,max:number){return boundedResponse(new Response(req.body),max)}
