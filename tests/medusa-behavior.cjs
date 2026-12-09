const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const ts = require('/workspace/projects/lettuceprint/node_modules/typescript')
function load(path, imports, env, extra={}) {
 const exports={}
 vm.runInNewContext(ts.transpileModule(fs.readFileSync(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{exports,require:n=>imports(n),process:{env},console,AbortController,...extra})
 return exports
}
;(async()=>{
 let state=null,effect,cleanup,previous,rendered, pending=[],timer
 const react={useState:()=>[state,v=>{state=v}],useEffect:(fn,deps)=>{if(JSON.stringify(deps)!==previous){cleanup?.();effect=fn;previous=JSON.stringify(deps)}}}
 const env={NEXT_PUBLIC_MEDUSA_BACKEND_URL:'https://example.invalid',NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY:'test'}
 const hook=load('src/lib/medusa-quote.ts',n=>n==='react'?react:{medusaPreviewEnabled:true},env,{
 setTimeout:fn=>(timer=fn,1),clearTimeout:()=>{timer=null},
 fetch:()=>new Promise(resolve=>pending.push(resolve))})
 const req=q=>({engine:'sticker',config:{quantity:q}})
 const render=(q,retry=0)=>{rendered=hook.useMedusaQuote(req(q),retry);if(effect){const e=effect;effect=null;cleanup=e()}return rendered}
 const flush=async()=>{await new Promise(r=>setImmediate(r))}
 const answer=(i,total,status=200)=>pending[i]({status,ok:status===200,json:async()=>({quote:{engine:'sticker',currencyCode:'usd',totalCents:total,unitPriceCents:1,rateVersion:1}})})
 assert.equal(render(100).status,'loading');timer()
 assert.equal(render(200).status,'loading');timer()
 answer(1,200);await flush();assert.equal(render(200).quote.totalCents,200)
 answer(0,100);await flush();assert.equal(render(200).quote.totalCents,200)
 assert.equal(render(300).status,'loading');assert.equal(rendered.quote,undefined);timer()
 answer(2,0,503);await flush();assert.equal(render(300).status,'unavailable');assert.equal(rendered.quote,undefined)
 assert.equal(render(300,1).status,'loading');timer();answer(3,0,400);await flush();assert.equal(render(300,1).status,'invalid');assert.equal(rendered.quote,undefined)
 for(const version of [1,2,0,-1,1.5,'1','v1',null,undefined,Number.MAX_SAFE_INTEGER+1]){
 const result=hook.fetchMedusaQuote(req(400),new AbortController().signal)
 pending[pending.length-1]({status:200,ok:true,json:async()=>({quote:{engine:'sticker',currencyCode:'usd',totalCents:400,unitPriceCents:1,rateVersion:version}})})
 assert.equal((await result).status,version===1||version===2?'ready':'unavailable')
 }
 console.log('PASS positive integer rateVersion validation without coercion')
 cleanup()
 console.log('PASS executed hook lifecycle: superseded response, config change, retry, 503, 400; no stale quote')
 let stripe=0,parsed=0
 const single={size:'2" x 2"',quantity:100,material:'standard',finish:'matte',rush:'standard',productName:'Custom Stickers'}
 const multi={items:[{id:'a',product:'Custom Stickers',size:'2" x 2"',qty:100,material:'standard',finish:'matte',rush:'standard',totalCents:100}]}
 for(const enabled of [true,false]){
 const route=load('src/app/api/checkout/route.ts',n=>{
 if(n==='@/lib/medusa-preview')return {medusaPreviewEnabled:enabled,MEDUSA_PURCHASING_BLOCKED:'blocked'}
 if(n==='next/server')return {NextResponse:{json:(body,opts)=>({body,status:opts?.status||200})}}
 if(n==='@/lib/stripe')return {getStripe:()=>{stripe++;return {checkout:{sessions:{create:async()=>({url:'test'})}}}}}
 if(n==='@/lib/sticker-catalog')return {STICKER_PRODUCT_MATERIALS:{'Custom Stickers':['standard']}}
 if(n==='@/lib/pricing')return {calculateCustomStickerPrice:()=>({totalCents:1000})}; return new Proxy({}, {get:(_,key)=>key==='isTentItem'?()=>false:()=>null})
 },{NEXT_PUBLIC_MEDUSA_PRICE_READ:String(enabled),NEXT_PUBLIC_SITE_URL:'https://example.invalid'})
 for(const body of [single,multi,{},null]){
 const before=stripe,p=parsed
 const result=await route.POST({json:async()=>{parsed++;if(body===null)throw Error('malformed JSON');return body}})
 if(enabled){assert.equal(result.status,403);assert.equal(parsed,p);assert.equal(stripe,before)}
 else {assert.equal(parsed,p+1);assert.notEqual(result.status,403); if(body===single || body===multi){assert.equal(result.status,200);assert.equal(result.body.url,'test');assert.equal(stripe,before+1)} else assert.equal(stripe,before)}
 }
 }
 assert.ok(stripe>=2,'flag-off valid requests must reach Stripe stub')
 console.log('PASS checkout opt-in blocks valid single/multi and invalid/malformed before parse/Stripe; flag-off parses and valid branches call Stripe:',stripe)
})().catch(e=>{console.error(e);process.exitCode=1})
