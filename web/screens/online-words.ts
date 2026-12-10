/**
 * What the online screens say, and small things they share: the map's Online
 * card (online-card.ts), the figure picker (online-pick.ts) and the table
 * (online.ts).
 */
import { type Item, itemOf } from '../../server/src/catalog'
import { PUPPETS } from '../puppet/cast.js'
import * as store from '../store.js'
import type { Net, SeatAs, WalletView } from '../online/net.js'
import { firstName } from '../online/names.js'

/** How every player is drawn by default: the Stranger, in their own colour. */
export const FIGURE = 'stranger'

/** The puppet a catalogue figure is drawn as: the Stranger until its art is built. */
export const puppetOf = (figure: string | undefined): string => {
  const p = itemOf(figure)?.puppet
  return p && PUPPETS[p] ? p : FIGURE
}

export const clockTime = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })

/** How this player sits down: their colour and the first name they signed. */
export function seatAs(): SeatAs {
  const s = store.get()
  return { colour: s.settings.accent, name: firstName(s.player?.name ?? '') ?? undefined }
}

export const COLLECTION: Record<Item['collection'], string> = { base: 'Everyone’s', fortune: 'Fortune', steam: 'Steam edition', beta: 'Beta testers', legends: 'Legend', campaign: 'Begun again' }

export const BUY_REFUSED: Record<string, string> = {
  insufficient: 'Not enough chips in your wallet for that one.',
  owned: 'You already own it.',
  'not-for-sale': 'That one is not sold for chips.',
  'refund-debt': 'Not while a refund is still owed.',
  offline: 'Could not reach the online server.',
}

export const REFUSED: Record<string, string> = {
  'too-late': 'Too late: your time ran out.',
  'not-your-turn': 'It is not your turn.',
  stale: 'The table moved on; try again.',
  'bad-amount': 'That bet size is not allowed.',
  insufficient: 'Not enough chips for a seat.',
  'refund-debt': 'Your account has an unpaid refund; contact support.',
  'no-hand': 'No hand is being played.',
  'no-table': 'No table has that code. Check it with whoever gave it to you.',
  'table-full': 'That table is full.',
  'try-again': 'Could not set up a table just now; try again.',
  'not-owned': 'You do not own that figure yet.',
  'steam-only': 'That figure is worn on the Steam edition.',
}

/**
 * Send a private table's code to friends: the phone's share sheet (Messages,
 * WhatsApp...) in the apps, the browser's where it has one, else copied to
 * the clipboard to paste into a message. `said` gets a line for the player
 * when there was no sheet to show.
 */
export async function shareCode(code: string, said: (msg: string) => void): Promise<void> {
  const text = `Sit down with me at Legends Poker: open Online on the map and enter the code ${code}.`
  const cap = (window as any).Capacitor
  const cancelled = (e: unknown) => /abort|cancel/i.test(`${(e as Error)?.name ?? ''} ${(e as Error)?.message ?? e}`)
  try {
    if (cap?.isNativePlatform?.() && cap.Plugins?.Share) {
      await cap.Plugins.Share.share({ title: 'Legends Poker', text, dialogTitle: 'Share your table code' })
      return
    }
    if (typeof navigator.share === 'function') {
      await navigator.share({ title: 'Legends Poker', text })
      return
    }
  } catch (e) {
    if (cancelled(e)) return
  }
  try {
    await navigator.clipboard.writeText(text)
    said(`Copied: paste it into a message. The code is ${code}.`)
  } catch {
    said(`Your table code is ${code}.`)
  }
}

/**
 * A seat this account still has from before (the app was closed at a table,
 * the phone died): given up, not offered back (the owner). Leaves it and waits
 * until its chips are back in the wallet, which is at once between hands and
 * when the hand ends otherwise (their turns are played for them meanwhile).
 * `said` gets a line for the player while it waits; returns the wallet after.
 */
export async function giveUpOldSeat(net: Net, w: WalletView, said: (msg: string) => void, alive: () => boolean): Promise<WalletView> {
  if (!w.seatedAt) return w
  said('You were still seated at a table from before. Leaving it…')
  await net.leave(w.seatedAt).catch((e) => console.warn('leaving the old seat', e))
  const at = w.seatedAt
  for (let tries = 0; tries < 100 && alive(); tries++) {
    w = await net.wallet()
    if (!w.seatedAt) { said(''); return w }
    said('Your last hand there is being played out; your chips come back when it ends.')
    // nobody else may be at that table to move its clock on: move it here
    net.tick(at).catch((e) => console.warn(e))
    await new Promise((r) => setTimeout(r, 3000))
  }
  return w
}
