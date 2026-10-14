# Exact-deployment protected Preview integration

Staff BFF uses deployment-bound Ed25519 requests to the fixed Railway staging endpoint, not a Vercel PostgreSQL pool. Native credentials stay in encrypted Railway sessions. Browser cookie is Secure/HttpOnly/SameSite=Strict/Path=/staff; session token is removed from JSON. Exact immutable Preview origin, Origin/Fetch Metadata checks and server-verified CSRF are required. Public/production, wrong project, absent key or platform identity, aliases and mismatched optional origin fail closed.

Operator injects one unique private key for exactly one deployment via a protected non-argv create path; no Preview-wide/branch-wide secret. Platform VERCEL_DEPLOYMENT_ID is signed, matching public key registered on Railway only after exact deployment/source/protection verification. Missing VERCEL_URL under SSO fails404, never a protection bypass. No database credential or native bearer is required by the Preview BFF.

Required runtime: LP_STAFF_STAGING_PILOT=true; LP_PROTECTED_SESSION_KEY_ID; LP_PROTECTED_SESSION_PRIVATE_KEY; LP_STAFF_MEDUSA_URL fixed to the staging API. Platform Preview/project/deployment/URL identity checked in staff-protected-config.ts. Optional LP_STAFF_ORIGIN must exactly equal the generated URL. Production route remains404 even if local-pilot flags are set.

Synthetic customer review has a separate LP_CUSTOMER_REVIEW_STAGING_PILOT=true flag, requires the same exact Preview gate and existing publishable store key, and receives the fixed staging API origin from its server page. Customer native bearer remains component-memory-only and separate from staff sessions. Exact frontend origin must be allowed by staging customer CORS. No real customer enrollment, live checkout or public navigation changes.

Local verification: production-mode build; /staff, /staff/api/session and synthetic /review all404 with local-pilot flags only; TypeScript and focused ESLint;15 session/config/BFF test groups, including signature bytes, no session token JSON, Secure cookie and blocked origin/alias/admin path. BFF fetch is mocked in that focused test; actual Medusa/DB integration evidence belongs to backend. Hosted SSO, keys, HTTPS/browser and capacity remain operator acceptance, not claimed by local tests.

Backend operator runbook: backend/docs/PROTECTED-SESSION-INTEGRATION-2026-10-14.md in the LP Medusa project. Rollback disables the backend key/gate first and revokes affected sessions; preserve authorization/audit and never restore unrestricted native identities by reverting middleware alone.
