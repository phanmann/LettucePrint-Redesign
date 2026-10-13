# Local staff workspace pilot

## Scope and safe default

Standalone `/staff` page and `/staff/api/*` BFF, no public navigation/layout changes. Uses the Medusa synthetic Job/quote/proof APIs from backend `f3a5dde919056b46b56d828b9c51a811eee0b843`. Customer approval is a separate backend customer boundary: the staff UI has no impersonation/approve-on-behalf control. The pilot lists scoped Jobs, creates a synthetic Job, saves a server-priced standard sticker draft, publishes a stored draft, publishes the harmless proof fixture and requests approval-guarded production start.

**Local development only.** Both page and APIs require `NODE_ENV=development` and `LP_STAFF_LOCAL_PILOT=true`. Production returns404 even if the flag is true. This is intentional until shared durable session storage, production cookie policy and browser QA are accepted. It must not be called a Preview-ready or production staff session system.

Local configuration: `LP_STAFF_ORIGIN` is the exact HTTP origin of the local Next app; `LP_STAFF_MEDUSA_URL` is an HTTP loopback backend origin (127.0.0.1/localhost, no credentials or path). These are server-only variables. The Medusa fixture must have an existing native user/password identity plus active server-owned staff membership; sign in after the provisioning second. Never put a shared administrator credential in the BFF.

## Session boundary

- Browser receives only a 256-bit opaque HttpOnly, SameSite=Strict cookie, path `/staff`. Insecure HTTP cookie is confined to this development-only pilot; production routes are unconditionally off.
- Native bearer credentials remain in server-local mode0600 files beneath mode0700 `.runtime/staff-pilot-sessions`; filenames hash the opaque session ID. Never localStorage, client response, public environment or cookie contents.
- 15-minute idle and8-hour absolute expiry; login rotates session and CSRF, removes the previous session; logout deletes it. Touching existing file metadata cannot recreate a deleted session through a late rename.
- Every authenticated request rechecks `/admin/lp/cockpit/me`; backend membership changes invalidate the BFF session. Role cookies and browser Authorization are not authority.
- All mutations require exact configured Origin; authenticated mutations also require a timing-safe session-bound CSRF header. Login uses strict Origin checking. Local per-process login/mutation rate bounds apply.
- Explicit method/path proxy allowlist, bounded JSON bodies, only limit/offset queries. No arbitrary native admin, refund, role or customer endpoints can be proxied.

This single-host file store and per-process limiter are not a serverless/multi-instance deployment design. No new provider/infrastructure/account settings were created.

## Verification and limits

- Three session unit groups PASS: private persistence, expiry/rotation/logout replay; exact-byte CSRF; proxy allowlist.
- Three BFF HTTP groups PASS against fresh real Medusa native email/password login and PostgreSQL: authentication/cookies/Origin/CSRF/role tampering; rotation/logout replay; membership disablement.
- Scoped ESLint and full TypeScript PASS.
- Full Next16.3.7 optimized webpack build PASS in an isolated environment without copied .env files. Exact locked Linux optional binaries were restored with SHA512 verification; package manifest and lockfile unchanged.
- Built production runtime verifies `GET /staff`, `GET|POST /staff/api/session`, and `POST /staff/api/jobs` return404 with the pilot flag=true.
- **Desktop/mobile browser QA BLOCKED:** OpenClaw `browser.open` with target=sandbox returned `browser navigation blocked by policy`. No host/browser-profile fallback, screenshot, visual/layout, browser login or browser reload acceptance is claimed. The original runtime harness exited nonzero at its browser-pass assertion and stopped services; the three already-passing BFF groups are recorded independently, not relabelled browser success.

Evidence is project-local in backend `tests/integration/staff-ui/evidence.json`; reproducible harness `tests/integration/staff-ui/run.mjs`/`seed.ts`. Tests use generated synthetic credentials in private scratch files, never repository credentials or real customer data. Local runtime services are stopped after testing. No payment, customer send, public website deployment or production release.

## Worktree ownership and artifact

LP Website coordination response identified no overlapping staff/auth writer in its context (live writer status not independently verified); scope is only this isolated Medusa pilot. Public layout/navigation remain unchanged.

The mounted `.git` file references host metadata unavailable in Docker. Before edits, read-only comparison against mounted storefront-repo verified an unchanged tree at `4bbe72e` (both feature refs point there). Builder created separate project-local Git metadata at `/workspace/backend/.runtime/staff-ui.git`, selected `feat/medusa-integration` and used a private index with explicit `--work-tree=/workspace/storefront-worktree`. Host `.git` pointer, other checkout metadata and global config were not changed. Commit/bundle handoff is required to import the exact feature commit into host-side canonical metadata before any authorized push; do not assume that happened.

Remaining: sandbox browser access and desktop/mobile QA; durable shared production BFF session/rate-limit adapter and secure cookie configuration; customer approval UI; exact staging owner bootstrap/admin integration review and deployment acceptance. Printavo remains live and checkout off.
