/**
 * While online play is being tried out (the owner, 2 December 2026: "for
 * now, we are just testing things"):
 * - every figure in the catalogue can be worn, owned or not, Steam or not;
 * - a player can add 2,000 chips to their wallet whenever they like (a
 *   ledger GRANT with its own entry, so the book still reconciles and the
 *   daily supply check counts it as minted).
 *
 * On only where ONLINE_TESTING=1 is set for the functions:
 * server/.env.legends-poker for the live project, and `npm run emulators`
 * for local play (scripts/emulators.mjs). The checks, `check:emu` included,
 * run without it, so they test the rules as they will ship. Before launch: take the line out of
 * .env.legends-poker and deploy the functions again (OWNER-TODO.md).
 */
export const TESTING = process.env.ONLINE_TESTING === '1'

/** What "Add 2,000 chips" adds. */
export const TEST_CHIPS = 2000
