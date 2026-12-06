/**
 * Top-up reminders (the owner, 5 December 2026: notifications when the
 * chips are topped up, so players come back and do not forget the app).
 *
 * A LOCAL notification, set on the phone itself: no server, no push keys,
 * no Apple account. Whenever the player's chips (wallet and table together)
 * are under the top-up's 2,000, ONE reminder is set for the next window
 * (midnight and noon UTC, ledger.ts): "Your chips are back up to 2,000."
 * At 2,000 or more, or with refund debt (no top-up then), it is taken down.
 * Ignored, it does not come again: the top-up never stacks, so a second
 * would say nothing new. A tap opens Online on the map.
 *
 * Kept current from every wallet read (net.ts) and from the table screen's
 * own stack (online.ts), so a player who loses at the table and closes the
 * app is still reminded. The iPhone and Android apps only: the Steam build
 * and the browser are not running when it would fire.
 *
 * Asked once, on the Online card, the first time the player is short
 * (online-remind.ts); the system's permission prompt comes only after they
 * say yes. Switched in Settings.
 */
import { TOP_UP_TO, nextReset } from '../../server/src/ledger'
import * as store from '../store.js'

/** The one reminder, replaced each time. */
const ID = 2000
export const REMINDER_TEXT = 'Your chips are back up to 2,000. A seat is waiting.'

/** What the reminder is worked out from: chips outside any table, the stack
 *  at one, refund debt, and the next window as the server last said it. */
export type Chips = { outside: number; atTable: number; debt: number; next: number }

/** When to remind, or null: only while the top-up would add chips. Pure. */
export function reminderAt(c: Chips, now: number): number | null {
  if (c.debt > 0 || c.outside + c.atTable >= TOP_UP_TO) return null
  return c.next > now ? c.next : nextReset(now)
}

const plugin = (): any => {
  const cap = (window as any).Capacitor
  return cap?.isNativePlatform?.() ? cap.Plugins?.LocalNotifications : undefined
}
/** This copy can remind: the iPhone or Android app with the plugin in it. */
export const remindersHere = (): boolean => !!plugin()

let chips: Chips | null = null
/** The time the reminder is set for now (null: none), or undefined: not known. */
let set: number | null | undefined
let queue: Promise<void> = Promise.resolve()

/** The last chips known, for the Online card's ask. */
export const chipsNow = (): Chips | null => chips

/** Every wallet read (net.ts). */
export function noteWallet(w: { wallet: number; atTables: number; debt: number; nextTopUp: number }): void {
  chips = { outside: w.wallet, atTable: w.atTables, debt: w.debt, next: w.nextTopUp }
  update()
}

/** The table screen: the player's own stack as the table shows it. */
export function noteStack(stack: number): void {
  if (!chips || chips.atTable === stack) return
  chips = { ...chips, atTable: stack }
  update()
}

/** Set, move or take down the reminder, one change at a time. */
function update(): void {
  queue = queue.then(async () => {
    const p = plugin()
    if (!p || !chips || store.get().settings.topUpReminders !== true) return
    const at = reminderAt(chips, Date.now())
    if (at === set) return
    try {
      await p.cancel({ notifications: [{ id: ID }] })
      if (at !== null) {
        await p.schedule({
          notifications: [{
            id: ID, title: 'Legends Poker', body: REMINDER_TEXT,
            // a few minutes late is fine: never ask Android for exact alarms
            schedule: { at: new Date(at), allowWhileIdle: true }, isExactNotification: false,
            smallIcon: 'ic_stat_spade', extra: { route: '/tour/online' },
          }],
        })
      }
      set = at
    } catch (e) {
      set = undefined
      console.warn('top-up reminder', e)
    }
  })
}

/** The player said yes: ask the system, then set the reminder. Whether reminders are on. */
export async function turnOn(): Promise<boolean> {
  const p = plugin()
  if (!p) return false
  let on = false
  try {
    let perm = await p.checkPermissions()
    if (perm.display !== 'granted' && perm.display !== 'denied') perm = await p.requestPermissions()
    on = perm.display === 'granted'
  } catch (e) {
    console.warn('top-up reminder permission', e)
  }
  store.update((s) => { s.settings.topUpReminders = on })
  set = undefined
  update()
  return on
}

/** No reminders: take down any that is set. */
export async function turnOff(): Promise<void> {
  store.update((s) => { s.settings.topUpReminders = false })
  set = undefined
  await plugin()?.cancel({ notifications: [{ id: ID }] }).catch(() => {})
}

/**
 * At boot, in the apps: a tap on the reminder opens its route; and if the
 * phone's own switch for the game's notifications was turned off since,
 * reminders are off here too (Settings shows it, and asks again on).
 */
export function initReminders(open: (route: string) => void): void {
  const p = plugin()
  if (!p) return
  p.addListener('localNotificationActionPerformed', (a: any) => {
    const route = a?.notification?.extra?.route
    if (typeof route === 'string' && route.startsWith('/')) open(route)
  })
  if (store.get().settings.topUpReminders) {
    p.checkPermissions()
      .then((perm: { display: string }) => { if (perm.display !== 'granted') store.update((s) => { s.settings.topUpReminders = false }) })
      .catch(() => {})
  }
}
