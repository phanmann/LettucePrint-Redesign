import { createPrivateKey } from 'node:crypto'
export const STAFF_BACKEND='https://medusa-api-production-3be4.up.railway.app'
export const STAFF_PROJECT='prj_YPzTqDfzd7FjWNTumaj6ZNqoc4P5'
export const STAFF_AUDIENCE='lp-medusa-staging-staff-session-v1'
export function protectedStaffConfig(env:NodeJS.ProcessEnv=process.env) {
 try{
  if(env.NODE_ENV!=='production'||env.VERCEL!=='1'||env.VERCEL_ENV!=='preview'||env.VERCEL_PROJECT_ID!==STAFF_PROJECT||env.LP_STAFF_STAGING_PILOT!=='true'||env.LP_STAFF_LOCAL_PILOT==='true'||env.NODE_TLS_REJECT_UNAUTHORIZED==='0')return null
  const deployment=env.VERCEL_DEPLOYMENT_ID??'', keyId=env.LP_PROTECTED_SESSION_KEY_ID??''
  if(!/^dpl_[A-Za-z0-9]+$/.test(deployment)||!/^ps_[A-Za-z0-9_-]{8,80}$/.test(keyId))return null
  const origin='https://'+env.VERCEL_URL,url=new URL(origin)
  if(!url.hostname.endsWith('.vercel.app')||url.origin!==origin||url.port||(env.LP_STAFF_ORIGIN!==undefined&&env.LP_STAFF_ORIGIN!==origin)||env.LP_STAFF_MEDUSA_URL!==STAFF_BACKEND)return null
  const privateKey=createPrivateKey(env.LP_PROTECTED_SESSION_PRIVATE_KEY??'')
  if(privateKey.asymmetricKeyType!=='ed25519')return null
  return {deployment,keyId,privateKey,origin,backend:STAFF_BACKEND,audience:STAFF_AUDIENCE}
 }catch{return null}
}
