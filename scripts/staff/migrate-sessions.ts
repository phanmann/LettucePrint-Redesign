import { configuredStaffStore, STAFF_SESSION_SCHEMA } from '../../src/lib/staff-session-postgres'
async function main() {
 const store = configuredStaffStore()
 try { await store.pool.query(STAFF_SESSION_SCHEMA); await store.prune(); console.log('Staff session schema ready') }
 finally { await store.pool.end() }
}
main().catch(() => { console.error('Staff session migration failed'); process.exitCode = 1 })
