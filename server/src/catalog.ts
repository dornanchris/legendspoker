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

export const CATALOG_VERSION = 4

/** How an item is acquired. */
export type Source = 'free' | 'chips' | 'steam' | 'steam_bonus' | 'beta'

export type Item = {
  id: string
  name: string
  collection: 'base' | 'fortune' | 'steam' | 'beta' | 'legends' | 'campaign'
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
  /** A campaign legend's character id (data/characters): the picker offers it
   *  once the player has knocked them out in the campaign (LEGENDS). */
  legend?: string
  /** Listed once the player has won the campaign's finale and begun again
   *  (the save's `prestige`, read on the device). */
  begunAgain?: boolean
}

/**
 * The campaign's legends, online (the owner, 9 December 2026: "You have to
 * beat them face up"): knock one out at a campaign table and they can be
 * bought online for a few chips, so the figure is a purchase on the account.
 * Priced by their home table: 100 at the White House, 50 more a table, 450 at
 * the Station and for Loki, 500 for the Phoenix and Death. The sale is the
 * server's (the `purchase` ledger step); the campaign's record only puts the
 * figure in the picker (the save's knockouts, read on the device), so an
 * edited save can buy early, never free. Online a legend plays its random
 * fidgets and the table's public actions, never a tell (rule 3).
 * [character id, name, chips]; the item is `legend_<id>`, drawn as the
 * character's puppet, Death as a player (`death_player`). check:data holds
 * this list to data/characters.
 */
const LEGEND_LIST: readonly (readonly [string, string, number])[] = [
  ['lincoln', 'Abraham Lincoln', 100], ['roosevelt', 'Theodore Roosevelt', 100], ['fdr', 'Franklin D. Roosevelt', 100],
  ['washington', 'George Washington', 100], ['jfk', 'John F. Kennedy', 100],
  ['socrates', 'Socrates', 150], ['leonidas', 'Leonidas', 150], ['medusa', 'Medusa', 150],
  ['cyclops', 'Polyphemus the Cyclops', 150], ['odysseus', 'Odysseus', 150],
  ['kidd', 'Captain William Kidd', 200], ['silver', 'Long John Silver', 200], ['davy_jones', 'Davy Jones', 200],
  ['blackbeard', 'Blackbeard', 200],
  ['merlin', 'Merlin', 250], ['lancelot', 'Sir Lancelot', 250], ['green_knight', 'The Green Knight', 250], ['arthur', 'King Arthur', 250],
  ['spartacus', 'Spartacus', 300], ['pope', 'Pope Alexander VI', 300], ['cerberus', 'Cerberus', 300], ['scipio', 'Scipio Africanus', 300],
  ['caesar', 'Julius Caesar', 300],
  ['cheshire_cat', 'The Cheshire Cat', 350], ['nemo', 'Captain Nemo', 350], ['sherlock', 'Sherlock Holmes', 350],
  ['javert', 'Inspector Javert', 350],
  ['van_helsing', 'Abraham Van Helsing', 400], ['jekyll', 'Dr. Henry Jekyll', 400], ['hyde', 'Edward Hyde', 400],
  ['wolf_man', 'The Wolf Man', 400], ['headless_horseman', 'The Headless Horseman', 400], ['dracula', 'Count Dracula', 400],
  ['grey_alien', 'The Grey', 450], ['martian', 'The Martian', 450], ['robot', 'The Robot', 450], ['astronaut', 'The Astronaut', 450],
  ['the_ai', 'The AI', 450], ['loki', 'Loki', 450],
  ['phoenix', 'The Phoenix', 500], ['death', 'Death', 500],
]

export const LEGENDS: readonly Item[] = LEGEND_LIST.map(([id, name, price]) => ({
  id: `legend_${id}`, name, collection: 'legends' as const, price, source: 'chips' as const, steamOnly: false,
  puppet: id === 'death' ? 'death_player' : id, legend: id,
}))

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
  // the campaign's legends, once knocked out (CATALOG_VERSION 3)
  ...LEGENDS,
  // the Revenant, the Stranger come back (CATALOG_VERSION 4): free like the Stranger, and listed once the
  // campaign is won and begun again (the owner, 10 December 2026). The server cannot see a campaign, so it
  // lets anyone wear it who asks; the picker offers it only to those who have begun again. Cosmetic only.
  { id: 'revenant', name: 'The Revenant', collection: 'campaign', price: null, source: 'free', steamOnly: false, puppet: 'revenant', begunAgain: true },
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

/** Whether an account's `owned` map holds an item (a free one, the Stranger or the Revenant, is everyone's). */
export const owns = (owned: Record<string, Owned> | undefined, id: string) => id === DEFAULT_FIGURE || itemOf(id)?.source === 'free' || !!owned?.[id]

/** Whether this item can be worn from this platform. */
export const wearable = (item: Item, platform: Platform) => !item.steamOnly || platform === 'steam'

/** The figure a player sits down as: their choice if they own it and may wear
 *  it here, else the Stranger. `open`: while online play is tested
 *  (testing.ts), any figure in the catalogue. */
export function figureFor(owned: Record<string, Owned> | undefined, chosen: unknown, platform: Platform, open = false): string {
  const item = itemOf(chosen)
  return item && (open || (owns(owned, item.id) && wearable(item, platform))) ? item.id : DEFAULT_FIGURE
}
