import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
import ts from 'typescript'
import {NextRequest,NextResponse} from 'next/server'
import * as core from '../../src/lib/staff-session-core'

for(const scenario of [
 {name:'JSON 503',status:503,expected:503},
 {name:'transport rejection',reject:true,expected:503},
 {name:'genuine 401',status:401,expected:401},
 {name:'successful login',status:200,expected:200},
])test('local pilot login: '+scenario.name,async()=>{
 let creates=0,calls=0
 const modules:Record<string,unknown>={
  'server-only':{},'next/server':{NextRequest,NextResponse},'./staff-session-core':core,
  './staff-protected-config':{protectedStaffConfig:()=>null},
  './staff-protected-bff':{protectedStaffBff:()=>{throw Error('unexpected production delegation')}},
  './staff-session-postgres':{configuredStaffStore:()=>({limited:async()=>false,create:async()=>{creates++;return {token:'b'.repeat(43),session:{csrf:'c'.repeat(43)}}}})},
 }
 const exports:{staffBff?: (req:NextRequest,parts:string[])=>Promise<NextResponse>}={}
 const code=ts.transpileModule(fs.readFileSync(new URL('../../src/lib/staff-bff.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText
 vm.runInNewContext(code,{exports,require:(name:string)=>{assert.ok(Object.hasOwn(modules,name));return modules[name]},URL,AbortSignal,process:{env:{NODE_ENV:'development',LP_STAFF_LOCAL_PILOT:'true',LP_STAFF_ORIGIN:'http://localhost:3000',LP_STAFF_MEDUSA_URL:'http://localhost:9000'}},fetch:async()=>{
  calls++;if(scenario.reject)throw Error('synthetic rejection')
  return Response.json(calls===1?(scenario.status===200?{token:'synthetic-bearer'}:{message:'upstream private details'}):{role:'staff'},{status:calls===1?scenario.status:200})
 }})
 const response=await exports.staffBff!(new NextRequest('http://localhost:3000/staff/api/session',{method:'POST',headers:{origin:'http://localhost:3000',cookie:'lp_staff_pilot='+'a'.repeat(43)},body:JSON.stringify({email:'qa@synthetic.invalid',password:'synthetic'})}),['session'])
 assert.equal(response.status,scenario.expected)
 assert.equal(creates,scenario.expected===200?1:0)
 assert.equal(calls,scenario.expected===200?2:1)
 // Local pilot historically preserves the cookie on invalid login too.
 if(scenario.expected!==200)assert.equal(response.headers.get('set-cookie'),null)
 assert.ok(!(await response.text()).includes('upstream private details'))
})
