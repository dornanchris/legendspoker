/**
 * Give an account the admin claim (or take it away), so it can use the
 * admin page. Run by the owner from a machine signed in to the project:
 *
 *   cd server
 *   GOOGLE_CLOUD_PROJECT=<project id> npx tsx scripts/make-admin.ts you@example.com
 *   GOOGLE_CLOUD_PROJECT=<project id> npx tsx scripts/make-admin.ts you@example.com --remove
 *
 * Credentials: `gcloud auth application-default login` once, or
 * GOOGLE_APPLICATION_CREDENTIALS pointing at a service account key that is
 * never committed. Against the emulators, set FIREBASE_AUTH_EMULATOR_HOST.
 * The account must have signed in to the admin page once (Google sign-in).
 * Sign out and in again for the claim to take effect. (While
 * REQUIRE_SECOND_FACTOR in src/admin.ts is on, it also sets up an
 * authenticator app there; production refuses admin calls without one.)
 */
import { initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'

const [email, flag] = process.argv.slice(2)
if (!email || !email.includes('@')) {
  console.error('usage: npx tsx scripts/make-admin.ts <email> [--remove]')
  process.exit(1)
}
initializeApp({ projectId: process.env.GOOGLE_CLOUD_PROJECT ?? process.env.GCLOUD_PROJECT })
const auth = getAuth()
const user = await auth.getUserByEmail(email)
const remove = flag === '--remove'
await auth.setCustomUserClaims(user.uid, { ...(user.customClaims ?? {}), admin: remove ? undefined : true })
console.log(`${email} (${user.uid}): admin ${remove ? 'removed' : 'granted'}`)
