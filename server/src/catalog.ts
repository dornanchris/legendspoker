/**
 * The online store's catalogue: every figure a player can be drawn as, with
 * a STABLE id that never changes or gets reused once released (the
 * collections spec). Pure data and rules, shared by the server and the
 * client, which only draws what the server says the player owns.
 *
 * Bump CATALOG_VERSION when an item is added or a price changes; each
 * entitlement records the version it was granted under, so a later price
 * change never rewrites what someone paid.
 */

export const CATALOG_VERSION = 2

/** How an item is acquired. */
export type Source = 'free' | 'chips' | 'steam' | 'steam_bonus' | 'beta'

export type Item = {
  id: string
  name: string
  collection: 'base' | 'fortune' | 'steam' | 'beta'
  /** Chips, for a 'chips' item; otherwise null. */
  price: number | null
  source: Source
  /** Chosen and worn only on the Steam build (seen by everyone at the table).
   *  Apple's rules on content bought elsewhere are still to verify. */
  steamOnly: boolean
  /** The puppet the table draws (web/puppet/cast.ts); the Stranger until it is built. */
  puppet: string
  /** Shown in the figure picker only to those who own it (and while online
   *  play is tested): it cannot be had any other way. */
  unlisted?: boolean
}

export const CATALOG: readonly Item[] = [
  { id: 'stranger', name: 'The Stranger', collection: 'base', price: null, source: 'free', steamOnly: false, puppet: 'stranger' },
  { id: 'money_bags', name: 'Money Bags', collection: 'fortune', price: 250_000, source: 'chips', steamOnly: false, puppet: 'money_bags' },
  { id: 'mr_money', name: 'Mr. Money', collection: 'fortune', price: 500_000, source: 'chips', steamOnly: false, puppet: 'mr_money' },
  { id: 'dr_diamonds', name: 'Dr. Diamonds', collection: 'fortune', price: 1_000_000, source: 'chips', steamOnly: false, puppet: 'dr_diamonds' },
  { id: 'gold_gentleman', name: 'The Gold Gentleman', collection: 'fortune', price: 2_500_000, source: 'chips', steamOnly: false, puppet: 'gold_gentleman' },
  { id: 'the_miser', name: 'The Miser', collection: 'fortune', price: 5_000_000, source: 'chips', steamOnly: false, puppet: 'the_miser' },
  { id: 'card_shark', name: 'The Card Shark', collection: 'steam', price: null, source: 'steam', steamOnly: true, puppet: 'card_shark' },
  { id: 'leprechaun', name: 'The Leprechaun', collection: 'steam', price: null, source: 'steam', steamOnly: true, puppet: 'leprechaun' },
  { id: 'phantom', name: 'The Phantom of the Opera', collection: 'steam', price: null, source: 'steam_bonus', steamOnly: true, puppet: 'phantom' },
  // the beta testers' figure (beta.ts): granted on the server, never sold (CATALOG_VERSION 2)
  { id: 'beta_tester', name: 'The Diver', collection: 'beta', price: null, source: 'beta', steamOnly: false, puppet: 'diver', unlisted: true },
]

export const DEFAULT_FIGURE = 'stranger'
/** The beta testers' figure (beta.ts; ONLINE-PLAN.md: the Diver). */
export const BETA_FIGURE = 'beta_tester'
export const FORTUNE = CATALOG.filter((i) => i.collection === 'fortune').map((i) => i.id)

export const itemOf = (id: unknown): Item | undefined => CATALOG.find((i) => i.id === id)

/** Where the player is playing from, as the client says. Cosmetic only: it
 *  decides whether a Steam figure is worn, nothing else. */
export type Platform = 'steam' | 'ios' | 'android' | 'web'
export const platformOf = (p: unknown): Platform => (p === 'steam' || p === 'ios' || p === 'android' ? p : 'web')

/** One owned item: how, when, under which catalogue, and the record that proves it. */
export type Owned = { source: Source; at: number; catalog: number; ref: string }

/** Whether an account's `owned` map holds an item (the Stranger is everyone's). */
export const owns = (owned: Record<string, Owned> | undefined, id: string) => id === DEFAULT_FIGURE || !!owned?.[id]

/** Whether this item can be worn from this platform. */
export const wearable = (item: Item, platform: Platform) => !item.steamOnly || platform === 'steam'

/** The figure a player sits down as: their choice if they own it and may wear
 *  it here, else the Stranger. `open`: while online play is tested
 *  (testing.ts), any figure in the catalogue. */
export function figureFor(owned: Record<string, Owned> | undefined, chosen: unknown, platform: Platform, open = false): string {
  const item = itemOf(chosen)
  return item && (open || (owns(owned, item.id) && wearable(item, platform))) ? item.id : DEFAULT_FIGURE
}
