/**
 * A guest name for every online player until accounts have display names
 * (ONLINE-PLAN.md, Phase B): two words picked by the player's id, the same
 * on every screen at the table, so "Pale Heron raises" means one person.
 * Made up of plain words, so there is nothing to moderate.
 */
const ADJECTIVES = [
  'Ashen', 'Amber', 'Bold', 'Brass', 'Cinder', 'Copper', 'Crimson', 'Dusky',
  'Gilded', 'Grey', 'Hollow', 'Iron', 'Ivory', 'Jade', 'Lucky', 'Midnight',
  'Misty', 'Old', 'Pale', 'Quiet', 'Restless', 'Rusty', 'Scarlet', 'Silent',
  'Silver', 'Sly', 'Smoky', 'Steady', 'Velvet', 'Wandering', 'Wry', 'Young',
]
const NOUNS = [
  'Badger', 'Bishop', 'Candle', 'Crow', 'Dice', 'Drifter', 'Falcon', 'Ferryman',
  'Fox', 'Gambler', 'Hare', 'Heron', 'Jack', 'Juggler', 'Lantern', 'Magpie',
  'Moth', 'Owl', 'Pilgrim', 'Raven', 'Rook', 'Sailor', 'Sparrow', 'Stag',
  'Stranger', 'Thistle', 'Tinker', 'Traveller', 'Viper', 'Weaver', 'Wolf', 'Wren',
]

export function guestName(uid: string): string {
  // FNV-1a: small, and the same everywhere
  let h = 0x811c9dc5
  for (let i = 0; i < uid.length; i++) h = Math.imul(h ^ uid.charCodeAt(i), 0x01000193)
  h >>>= 0
  return `${ADJECTIVES[h % ADJECTIVES.length]} ${NOUNS[(h >>> 5) % NOUNS.length]}`
}

/**
 * A first name as the invitation asks for it (the owner: the name signed at
 * the start is what online players see, "first name only obviously"): one
 * word of letters, an apostrophe or hyphen inside, at most 14, a capital
 * first. Null when there is nothing like a name in it. The server cleans the
 * name it is sent the same way (server/src/tables.ts seatName).
 */
export function firstName(v: string): string | null {
  if (typeof v !== 'string') return null
  const first = v.normalize('NFC').trim().split(/\s+/)[0] ?? ''
  const clean = first.replace(/[^\p{L}\p{M}'’-]/gu, '').replace(/^['’-]+|['’-]+$/g, '').slice(0, 14)
  return clean ? clean[0].toUpperCase() + clean.slice(1) : null
}

/** Whether a signature is a first name and nothing more ("chris" is: it is signed "Chris"). */
export function isFirstName(v: string): boolean {
  const name = firstName(v)
  const t = typeof v === 'string' ? v.normalize('NFC').trim() : ''
  return !!name && name.toLowerCase() === t.toLowerCase()
}

const NUMERALS = ['', '', ' II', ' III', ' IV', ' V']

/**
 * Every seat's name at an online table, by chair: the name the server kept
 * for them (their first name), or a guest name. Two of one name are told
 * apart in the order they sit: Anna, Anna II.
 */
export function seatNames(seats: ({ uid: string; name?: string } | null)[]): string[] {
  const seen = new Map<string, number>()
  return seats.map((s) => {
    if (!s) return ''
    const base = s.name || guestName(s.uid)
    const n = (seen.get(base) ?? 0) + 1
    seen.set(base, n)
    return base + (NUMERALS[n] ?? ` ${n}`)
  })
}
