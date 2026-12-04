/**
 * Buying chips online (Release 2's chip packs, server/src/stakes.ts): on the
 * map's Online card, in the figure picker when a seat is out of reach, and at
 * the table when the player is out of chips.
 *
 * DISCONNECTED for now: no Apple, Google or Steam purchase is wired up. While
 * online play is tested the server grants a pack free (`buyChips`); otherwise
 * the store is shown closed, with the top-up as the way back to a table. The
 * prices are proposals (open decision 7); in Release 2 each store shows its
 * own, in the player's currency. The Washington block (decision 11) is not
 * built yet: the server will say whether the store opens at all.
 */
import { PACKS, type Stake, stakeOf } from '../../server/src/stakes'
import { formatChips, h } from '../dom.js'
import type { Net, WalletView } from '../online/net.js'
import { clockTime } from './online-words.js'

const price = (usd: number) => `$${usd.toFixed(2)}`

/**
 * The packs, as buttons. `bought` gets the wallet after a pack is added;
 * `said` a line for the player (what was added, or why not).
 */
export function chipStore(net: Net, w: WalletView | null, bought: (w: WalletView) => void, said: (msg: string) => void): HTMLElement {
  const open = w?.chipStore === 'testing'
  const note = h('p', { class: 'chip-store-note' }, open
    ? 'Testing: packs are free while online play is tried out. Payments are not connected, and nothing is charged.'
    : `The chip store opens later.${w ? ` Until then, below 2,000 you are topped up to 2,000 at ${clockTime(w.nextTopUp)}.` : ''}`)
  const list = h('div', { class: 'chip-packs' })
  for (const p of PACKS) {
    const b = h('button', { type: 'button', class: 'ghost chip-pack', disabled: !open },
      h('b', null, formatChips(p.chips)), h('span', null, ' chips'), h('small', null, open ? `${price(p.usd)} · free while testing` : price(p.usd))) as HTMLButtonElement
    b.onclick = async () => {
      for (const x of list.querySelectorAll('button')) (x as HTMLButtonElement).disabled = true
      try {
        const r = await net.buyChips(p.id)
        if (r.error) { said(r.error === 'store-closed' ? 'The chip store is not open yet.' : `Could not add chips (${r.error}).`); return }
        const after = await net.wallet()
        said(`Added ${formatChips(p.chips)} chips: you have ${formatChips(after.wallet)}.`)
        bought(after)
      } catch (e) {
        said('Could not reach the online server.')
        console.error(e)
      } finally {
        if (list.isConnected) for (const x of list.querySelectorAll('button')) (x as HTMLButtonElement).disabled = !open
      }
    }
    list.append(b)
  }
  return h('div', { class: 'chip-store' }, h('h3', null, 'Buy chips'), list, note,
    h('p', { class: 'chip-store-note' }, 'Play money only: chips have no cash value and cannot be cashed out.'))
}

/** "Buy-in 10,000 · blinds 50/100". */
export const stakeLine = (s: Stake) => `Buy-in ${formatChips(s.buyIn)} · blinds ${formatChips(s.smallBlind)}/${formatChips(s.bigBlind)}`

/** The stake a route or setting names, or the 2,000 stake. */
export const stakeNamed = (id: string | undefined): Stake => stakeOf(id) ?? stakeOf('s2k')!
