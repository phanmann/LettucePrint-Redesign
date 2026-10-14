import test from 'node:test'
import assert from 'node:assert/strict'
import {generateKeyPairSync} from 'node:crypto'
import {protectedStaffConfig,STAFF_PROJECT,STAFF_BACKEND} from '../../src/lib/staff-protected-config'
const {privateKey}=generateKeyPairSync('ed25519')
const env:NodeJS.ProcessEnv={NODE_ENV:'production',VERCEL:'1',VERCEL_ENV:'preview',VERCEL_PROJECT_ID:STAFF_PROJECT,VERCEL_DEPLOYMENT_ID:'dpl_syntheticOne',VERCEL_URL:'synthetic-exact.vercel.app',LP_STAFF_ORIGIN:'https://synthetic-exact.vercel.app',LP_STAFF_MEDUSA_URL:STAFF_BACKEND,LP_STAFF_STAGING_PILOT:'true',LP_PROTECTED_SESSION_KEY_ID:'ps_syntheticOne',LP_PROTECTED_SESSION_PRIVATE_KEY:privateKey.export({type:'pkcs8',format:'pem'}).toString()}
test('exact Preview platform identity configuration',()=>assert.equal(protectedStaffConfig(env)?.deployment,'dpl_syntheticOne'))
for(const [name,extra] of Object.entries({production:{VERCEL_ENV:'production'},wrongProject:{VERCEL_PROJECT_ID:'wrong'},missingDeployment:{VERCEL_DEPLOYMENT_ID:undefined},branchAlias:{LP_STAFF_ORIGIN:'https://branch.vercel.app'},externalBackend:{LP_STAFF_MEDUSA_URL:'https://attacker.invalid'},noKey:{LP_PROTECTED_SESSION_PRIVATE_KEY:undefined},off:{LP_STAFF_STAGING_PILOT:undefined},localFlag:{LP_STAFF_LOCAL_PILOT:'true'},tlsDisabled:{NODE_TLS_REJECT_UNAUTHORIZED:'0'}}))test(name+' disabled',()=>assert.equal(protectedStaffConfig({...env,...extra}),null))
