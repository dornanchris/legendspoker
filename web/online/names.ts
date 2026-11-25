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
