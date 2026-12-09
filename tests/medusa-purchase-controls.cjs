/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS standalone transpileModule regression harness. */
// Source-only real Chromium DOM regression; no server, deployment, or live backend.
const path = require('node:path')
const {createRequire} = require('node:module')
const req = createRequire('/workspace/projects/lettuceprint/package.json')
const ts = req('typescript')
require.extensions['.tsx']=require.extensions['.js']; require.extensions['.ts']=require.extensions['.js']
const fs = require('node:fs')
const {chromium} = req('playwright')
const assert = require('node:assert/strict')
;(async()=>{
 for (const control of ['PricingCalculator','SpotUVCalculator','RollLabelCalculator','BusinessCardCalculator','PremiumBusinessCardCalculator']) for (const enabled of [true,false]) {
 const modules = {}, ids = new Map()
 function bundle(file, source) {
  if(ids.has(file)) return ids.get(file)
  const id=ids.size; ids.set(file,id)
  let code=source ?? fs.readFileSync(file,'utf8')
  if(file.endsWith('.json')) code='module.exports='+code
  else code=ts.transpileModule(code,{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2020,esModuleInterop:true},fileName:file}).outputText
  code=code.replace(/require\(["']([^"']+)["']\)/g,(match,name)=>{
   let resolved, stub
   if(name==='next/navigation'){resolved='router.js';stub='exports.useRouter=()=>({push:()=>{throw Error("navigation forbidden")}})'}
   else if(name.endsWith('ProductArtwork')){resolved='artwork.js';stub='exports.__esModule=true;exports.default=()=>null;exports.useProductOrder=()=>({artwork:{busy:false},addItem:()=>{throw Error("purchase forbidden")}})'}
   else resolved=name.startsWith('@/') ? req.resolve(path.join(process.cwd(),'src',name.slice(2))) : createRequire(path.isAbsolute(file)?file:path.join(process.cwd(),file)).resolve(name)
   return '__require('+bundle(resolved,stub)+')'
  })
  modules[id]='function(module,exports,__require){'+code+'}'
  return id
 }
 const entry=bundle(path.join(process.cwd(),'entry.tsx'),"import React from 'react'; import {createRoot} from 'react-dom/client'; import Card from './src/components/shop/"+control+"'; createRoot(document.getElementById('root')).render(<Card productName='Business Cards'/>);")
 const content='(()=>{const process={env:{NODE_ENV:"test",NEXT_PUBLIC_MEDUSA_VERIFIED_PREVIEW:"'+enabled+'",NEXT_PUBLIC_MEDUSA_PRICE_READ:"true",NEXT_PUBLIC_MEDUSA_BACKEND_URL:"https://quote.invalid",NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY:"synthetic"}};const modules={'+Object.entries(modules).map(([id,code])=>id+':'+code).join(',')+'};const cache={};function __require(id){if(cache[id])return cache[id].exports;const m=cache[id]={exports:{}};modules[id](m,m.exports,__require);return m.exports}__require('+entry+');})()'
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,args:['--no-sandbox']})
 try{
 const page=await browser.newPage(); const errors=[];page.on('pageerror',e=>errors.push(e.message))
 await page.setContent('<div id="root"></div>')
 await page.evaluate(()=>{window.calls=[];window.fetch=async(url,opts)=>{const r=JSON.parse(opts.body);window.calls.push(r);return {ok:true,status:200,json:async()=>({quote:{engine:r.engine,currencyCode:'usd',totalCents:r.config.quantity===100?12345:23456,unitPriceCents:123,rateVersion:2}})}}})
 await page.addScriptTag({content:content})
 if(['PricingCalculator','SpotUVCalculator','RollLabelCalculator'].includes(control)){await page.getByPlaceholder('e.g. 3.5').fill('3');await page.getByPlaceholder('e.g. 2.5').fill('2');}
 const button=page.getByRole('button',{name:'Add to cart',exact:true}); await button.waitFor({timeout:3000}).catch(async e=>{console.log(control,errors,await page.locator('body').innerText());throw e});
 assert.equal(await button.isDisabled(),enabled,control+' preview='+enabled);
 assert.deepEqual(errors,[]);
 console.log('PASS '+control+' preview='+enabled);
 }finally{await browser.close()}
}
})().catch(e=>{console.error(e);process.exitCode=1})
