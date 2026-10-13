import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import { StaffSessionStore, ABSOLUTE_MS, IDLE_MS, sameSecret, staffBackendPath } from '../../src/lib/staff-session-core'
test('opaque session persists privately, expires, rotates and cannot be replayed after logout',async()=>{
 await fs.mkdir('.runtime',{recursive:true})
 const dir=await fs.mkdtemp(path.resolve('.runtime/staff-session-test-'))
 const store=new StaffSessionStore(dir)
 try {
  const first=await store.create('synthetic-native-jwt');assert.equal(first.token.length,43);assert.notEqual(first.token,'synthetic-native-jwt')
  assert.equal((await new StaffSessionStore(dir).read(first.token))?.bearer,'synthetic-native-jwt')
  const [file]=await fs.readdir(dir);assert.ok(!file.includes(first.token));assert.equal((await fs.stat(path.join(dir,file))).mode&0o777,0o600)
  const second=await store.create('synthetic-native-jwt');assert.notEqual(first.token,second.token);assert.notEqual(first.session.csrf,second.session.csrf)
  await store.remove(first.token);assert.equal(await store.read(first.token),null)
  assert.ok(await store.read(second.token));assert.equal(await store.read(second.token,second.session.created+ABSOLUTE_MS+1),null)
  const idle=await store.create('synthetic');const files=await fs.readdir(dir)
  for(const file of files)await fs.utimes(path.join(dir,file),new Date(Date.now()-IDLE_MS-1000),new Date(Date.now()-IDLE_MS-1000))
  assert.equal(await store.read(idle.token),null)
  assert.equal(await store.read('../../escape'),null)
 }finally{await fs.rm(dir,{recursive:true,force:true})}
})
test('CSRF compares exact bytes including malformed Unicode',()=>{
 assert.equal(sameSecret('abc','abc'),true);assert.equal(sameSecret('abd','abc'),false);assert.equal(sameSecret(null,'abc'),false);assert.equal(sameSecret('€','x'),false)
})
test('BFF never proxies native administration or arbitrary paths/methods',()=>{
 assert.equal(staffBackendPath(['jobs','job_synthetic_a','proofs'],'POST'),'/admin/lp/cockpit/jobs/job_synthetic_a/proofs')
 for(const parts of [['admin','users'],['jobs','../users'],['jobs','a','refunds'],['jobs','a','proofs','extra'],['jobs','a?fields=*']])assert.equal(staffBackendPath(parts,'POST'),null)
 for(const method of ['DELETE','PUT','PATCH'])assert.equal(staffBackendPath(['jobs'],method),null)
})
