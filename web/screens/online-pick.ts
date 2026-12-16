/**
 * Choosing a figure before sitting down online (the owner: "before we enter,
 * we should go to a Character Selection page ... with a random button"). It
 * comes between the map's Online card and the table: Find a table, Start a
 * private table and Have a code? all land here first.
 *
 * The figures are the online catalogue (server/src/catalog.ts): the Stranger
 * in the player's colour, the Fortune skins, the Steam edition's three, and
 * the campaign's legends, each listed once the player has knocked them out in
 * the campaign on this device (the save's knockouts) or owns them. The
 * server decides what may be worn: owned, and on Steam for the Steam ones;
 * while online play is tested (server/src/testing.ts), every one of them.
 * Cosmetic only: nothing here touches a hand (rule 3), and the figure acts out
 * only what the table shows.
 *
 * The chosen figure stands in a live preview: breathing, blinking, and now
 * and then one of its own small loops, on a strip of felt.
 */
import { CATALOG, type Item, wearable } from '../../server/src/catalog'
import { formatChips, go, h } from '../dom.js'
import { type Net, type WalletView, connect } from '../online/net.js'
import { firstName } from '../online/names.js'
import { platform } from '../online/platform.js'
import * as telemetry from '../online/telemetry.js'
import { PUPPETS } from '../puppet/cast.js'
import { PuppetPlayer } from '../puppet/player.js'
import { type Mat, mul, scale, translate } from '../puppet/rig.js'
import * as store from '../store.js'
import { UNLOCK_ALL } from '../unlock.js'
import { header, wearsColour } from './shared.js'
import { colourPicker } from './settings.js'
import { BUY_REFUSED, COLLECTION, REFUSED, clockTime, giveUpOldSeat, puppetOf, seatAs } from './online-words.js'
import { keepAsk } from './online-keep.js'
import { chipStore, stakeLine, stakeNamed } from './online-store.js'
import { seatWith } from '../../server/src/stakes'

export type How = 'quick' | 'start' | 'join'

const HOW: Record<How, string> = { quick: 'Find a table', start: 'Start a private table', join: 'Join a private table' }

/**
 * Draw the picker into `screen`. `stakeId`: the stake chosen on the map's
 * card (quick play and a new private table; a code's table has its own).
 * `seated` is called with the table once the player has sat down; the caller
 * shows the table. Returns a cleanup.
 */
export function pickScreen(screen: HTMLElement, how: How, code: string, stakeId: string | undefined, seated: (net: Net, tableId: string) => void): () => void {
  const stake = stakeNamed(stakeId)
  /** What a seat costs here: the stake's buy-in, or a private table's once the server has said. */
  let need = how === 'join' ? 0 : stake.buyIn
  let alive = true
  let net: Net | null = null
  let wallet: WalletView | null = null
  let chosen = store.get().settings.onlineFigure ?? 'stranger'
  /** A seat from before is being given up: no sitting down until its chips are back. */
  let clearing = false
  const here = platform()

  const canvas = h('canvas', { class: 'pick-canvas', 'aria-hidden': 'true' }) as HTMLCanvasElement
  const figName = h('h2', { class: 'pick-name' })
  const figSub = h('p', { class: 'pick-sub' })
  const colourRow = h('div', { class: 'pick-colour' }, colourPicker(() => show()))
  const grid = h('ul', { class: 'pick-grid', role: 'radiogroup', 'aria-label': 'Your figure' })
  // the legends not yet knocked out are not listed (nor named: some are secrets)
  const legendNote = h('p', { class: 'pick-legends', hidden: true }, 'Knock a legend out in the campaign, and they can be bought here for a few chips.')
  const status = h('p', { class: 'pick-status', 'aria-live': 'polite' }, 'Connecting…')
  // after a purchase: the first figure owned is something to lose (online-keep.ts)
  const keepSlot = h('div', { class: 'keep-slot' })
  const random = h('button', { type: 'button', class: 'ghost pick-random' }, h('span', { 'aria-hidden': 'true' }, '⚄ '), 'Random') as HTMLButtonElement
  const sit = h('button', { type: 'button', class: 'primary pick-sit', disabled: true }, 'Sit down') as HTMLButtonElement
  const buy = h('button', { type: 'button', class: 'ghost', hidden: true }) as HTMLButtonElement
  // while online play is tested: short of a seat, top up here rather than on the map
  const topUp = h('button', { type: 'button', class: 'ghost', hidden: true }, 'Add 2,000 chips') as HTMLButtonElement
  // short of a seat: chip packs (online-store.ts)
  const buyChips = h('button', { type: 'button', class: 'ghost', hidden: true }, 'Buy chips') as HTMLButtonElement
  // the packs open over the picker: the side column has no room for them on a phone
  const storeSlot = h('div', { class: 'online-over pick-store', hidden: true })
  const me = firstName(store.get().player?.name ?? '') ?? ''
  const title = HOW[how]
  const sub = how === 'quick' ? `Up to five players · ${stakeLine(stake)}` : how === 'start' ? `Friends join with its code · ${stakeLine(stake)}` : ''
  screen.replaceChildren(h('div', { class: 'screen online-pick' },
    header('Choose your figure', '/tour/online'),
    h('div', { class: 'pick-body' },
      h('section', { class: 'pick-preview' }, h('div', { class: 'pick-stage' }, canvas), figName, figSub, colourRow),
      h('section', { class: 'pick-side' },
        h('p', { class: 'pick-for' }, h('b', null, title), ' · ', how === 'join' ? `table ${code}` : sub),
        grid,
        legendNote,
        h('div', { class: 'pick-actions' }, random, buy, topUp, buyChips, sit),
        status,
        keepSlot,
        h('p', { class: 'pick-note' }, me ? ['The others see you as ', h('b', null, me), ', drawn as this figure. It never shows them your cards.'] : 'How the others see you at the table. It never shows them your cards.'))),
    storeSlot))

  const has = (i: Item) => !!wallet && (wallet.testing || i.source === 'free' || (wallet.owned.includes(i.id) && wearable(i, here)))
  const tiles = new Map<string, HTMLButtonElement>()
  for (const i of CATALOG) {
    const url = `${PUPPETS[puppetOf(i.id)]?.base ?? ''}portrait.webp`
    const tag = h('small', null, COLLECTION[i.collection])
    const b = h('button', {
      type: 'button', role: 'radio', class: 'plain pick-tile', dataset: { id: i.id },
      onclick: () => { chosen = i.id; show(true) },
    }, h('span', { class: 'portrait', style: `background-image:url(${url})` }), h('span', { class: 'pick-tile-name' }, i.name), tag) as HTMLButtonElement
    tiles.set(i.id, b)
    grid.append(h('li', null, b))
  }
  /** A legend the player has knocked out in the campaign (this device's save). */
  const knockedOut = (i: Item) => !!i.legend && (store.get().characters[i.legend]?.youKnockedOut ?? 0) > 0
  /** The Revenant: the campaign won and begun again (this device's save). */
  const begunAgain = (i: Item) => !!i.begunAgain && store.get().prestige > 0
  /** An unlisted figure (the beta testers' Diver) shows only to those who own it, and while testing.
   *  A legend shows once knocked out or owned, the Revenant once begun again or owned (every one
   *  in the unlocked test build). */
  const listed = (i: Item) => i.legend ? UNLOCK_ALL || knockedOut(i) || !!wallet?.owned.includes(i.id)
    : i.begunAgain ? UNLOCK_ALL || begunAgain(i) || !!wallet?.owned.includes(i.id)
    : !i.unlisted || (!!wallet && (wallet.testing || wallet.owned.includes(i.id)))

  /** The tiles, the name under the preview, and what Sit down can do. */
  function show(greet = false) {
    // (a figure no longer listed here, once the wallet says so, falls back to the Stranger)
    const item = CATALOG.find((i) => i.id === chosen && (!wallet || listed(i))) ?? CATALOG[0]
    chosen = item.id
    for (const [id, b] of tiles) {
      const i = CATALOG.find((x) => x.id === id)!
      b.classList.toggle('on', id === chosen)
      b.setAttribute('aria-checked', String(id === chosen))
      b.classList.toggle('locked', !!wallet && !has(i))
      ;(b.parentElement as HTMLElement).hidden = !listed(i)
      const tag = b.lastElementChild as HTMLElement
      tag.textContent = !wallet || has(i) ? COLLECTION[i.collection]
        : i.source === 'chips' ? `${formatChips(i.price!)} chips` : 'Steam edition'
    }
    figName.textContent = item.name
    colourRow.hidden = !wearsColour(item.puppet)
    figSub.textContent = item.id === 'stranger' ? 'Everyone’s · in your colour'
      : item.begunAgain ? 'Yours for beginning again · in your colour'
      : item.source === 'beta' ? (wallet?.owned.includes(item.id) ? 'Given to the beta testers · yours to keep'
        : 'Given to the beta testers · yours after an online hand while testing')
      : !wallet || has(item) ? `${COLLECTION[item.collection]}${wallet?.testing && item.source !== 'free' ? ' · open while online play is tested' : ''}`
        : item.source === 'chips' ? `${COLLECTION[item.collection]} · ${formatChips(item.price!)} chips, kept for good`
          : item.source === 'steam_bonus' ? 'The Steam edition’s launch bonus' : 'With the Steam edition'
    legendNote.hidden = CATALOG.every((i) => !i.legend || listed(i))
    const ok = !!wallet && has(item)
    sit.disabled = !ok || !net || clearing
    topUp.hidden = !wallet?.testing || wallet.atTables > 0 || wallet.wallet >= 2000
    buyChips.hidden = !wallet || wallet.atTables > 0 || wallet.wallet >= need
    buy.hidden = ok || !wallet || item.source !== 'chips'
    if (!buy.hidden) {
      buy.textContent = `Buy for ${formatChips(item.price!)}`
      buy.disabled = wallet!.wallet < item.price!
    }
    preview.show(puppetOf(item.id), store.get().settings.accent ?? 'teal', greet)
  }

  // ---- Random: a quick roll through the figures, landing on one ------------------

  let rolling: ReturnType<typeof setTimeout> | null = null
  random.onclick = () => {
    // only what is listed: a legend not yet knocked out is never rolled onto
    const pool = CATALOG.filter((i) => has(i) && listed(i) && i.id !== chosen)
    if (!pool.length || rolling) return
    const land = pool[Math.floor(Math.random() * pool.length)]
    const order = CATALOG.filter((i) => has(i) && listed(i))
    let at = order.findIndex((i) => i.id === chosen)
    const steps = order.length * 2 + ((order.indexOf(land) - at + order.length) % order.length)
    let n = 0
    const tick = () => {
      at = (at + 1) % order.length
      n++
      for (const [id, b] of tiles) b.classList.toggle('rolling', id === order[at].id)
      if (n < steps) { rolling = setTimeout(tick, 40 + n * n * 0.9); return }
      rolling = null
      for (const b of tiles.values()) b.classList.remove('rolling')
      chosen = land.id
      // the Stranger, rolled, comes in a colour of its own too
      if (wearsColour(land.puppet)) {
        const swatches = colourRow.querySelectorAll<HTMLButtonElement>('button')
        swatches[Math.floor(Math.random() * swatches.length)]?.click()
      }
      show(true)
    }
    tick()
  }

  buy.onclick = async () => {
    const item = CATALOG.find((i) => i.id === chosen)
    if (!net || !item || item.source !== 'chips') return
    if (!buy.dataset.armed) {
      buy.dataset.armed = '1'
      buy.textContent = `Buy for ${formatChips(item.price!)}? Tap again`
      setTimeout(() => { delete buy.dataset.armed; if (alive) show() }, 5000)
      return
    }
    delete buy.dataset.armed
    buy.disabled = true
    const r = await net.buy(item.id).catch(() => ({ error: 'offline' }) as { error: string })
    if (!alive) return
    status.textContent = r.error ? (BUY_REFUSED[r.error] ?? `Could not buy ${item.name} (${r.error}).`) : `${item.name} is yours.`
    wallet = await net.wallet().catch(() => wallet)
    if (!alive) return
    show()
    if (!r.error && wallet) {
      // linked, or switched to another account: the picker loads that account afresh
      keepSlot.replaceChildren(keepAsk(wallet, net, () => { keepSlot.replaceChildren(); void load() }) ?? '')
    }
  }

  buyChips.onclick = () => {
    if (!net) return
    const said = h('p', { class: 'online-note', 'aria-live': 'polite' })
    const close = h('button', { type: 'button', class: 'ghost', onclick: () => { storeSlot.hidden = true } }, 'Close')
    storeSlot.replaceChildren(h('div', { class: 'online-over-box online-store-box' }, chipStore(net, wallet, (w) => {
      wallet = w
      if (!alive) return
      status.textContent = w.wallet >= need ? `You have ${formatChips(w.wallet)}: enough for a seat.` : seatNote(w)
      if (w.wallet >= need) setTimeout(() => { storeSlot.hidden = true }, 900)
      show()
    }, (msg) => { said.textContent = msg }), said, close))
    storeSlot.hidden = false
  }

  topUp.onclick = async () => {
    if (!net) return
    topUp.disabled = true
    try {
      const r = await net.addTestChips()
      wallet = await net.wallet()
      if (!alive) return
      status.textContent = r.error ? `Could not add chips (${r.error}).` : `Added 2,000 chips: you have ${formatChips(wallet.wallet)}.`
    } catch (e) {
      if (alive) status.textContent = 'Could not add chips just now.'
      console.error(e)
    } finally {
      topUp.disabled = false
      if (alive) show()
    }
  }

  sit.onclick = async () => {
    if (!net || !wallet) return
    sit.disabled = random.disabled = true
    status.textContent = how === 'start' ? 'Setting up your table…' : how === 'join' ? 'Looking for that table…' : 'Finding a table…'
    try {
      // the figure first, so the seat is drawn as it from the first hand
      if (wallet.figure !== chosen) {
        const f = await net.chooseFigure(chosen)
        if (f.error) throw Object.assign(new Error(f.error), { refused: f.error })
        wallet.figure = f.figure
      }
      store.update((s) => { s.settings.onlineFigure = chosen })
      const asked = Date.now()
      const r = how === 'start' ? await net.createPrivate(seatAs(), stake.id)
        : how === 'join' ? await net.joinPrivate(code, seatAs()) : await net.quickSeat(seatAs(), stake.id)
      if (!alive) return
      if (r.error) {
        const w = await net.wallet().catch(() => wallet!)
        wallet = w
        if (r.error === 'insufficient') need = r.buyIn ?? need
        show()
        status.textContent = r.error === 'insufficient' ? seatNote(w) : REFUSED[r.error] ?? `Could not sit down (${r.error}).`
        sit.disabled = random.disabled = false
        return
      }
      if (!r.reconnected) telemetry.track('online_queue', { outcome: 'seated', waitMs: Date.now() - asked })
      seated(net, r.tableId!)
    } catch (e: any) {
      if (!alive) return
      status.textContent = e?.refused ? REFUSED[e.refused] ?? `Could not choose that figure (${e.refused}).` : 'Could not reach the online server.'
      sit.disabled = random.disabled = false
      console.error(e)
    }
  }

  /** What to say when a seat is out of reach: its price, the wallet, the ways to more. */
  const short = (w: WalletView) => `A seat ${how === 'join' ? 'at that table ' : ''}costs ${formatChips(need)} chips; you have ${formatChips(w.wallet)}. `
    + (w.wallet < 2000 ? `Below 2,000 you are topped up to 2,000 at ${clockTime(w.nextTopUp)}; or buy chips.` : 'Buy chips, or choose a smaller stake on the map.')
  /** Short of the buy-in: out of reach, or at the smallest stake a seat with
   *  everything in the wallet (stakes.ts). Empty: the full buy-in is there. */
  const seatNote = (w: WalletView) => {
    if (!need || w.wallet >= need) return ''
    const take = seatWith(need, w.wallet)
    return take ? `You have ${formatChips(take)}: you sit down with all of it.` : short(w)
  }

  const load = async () => {
    try {
      net = await connect()
      // wake the table's functions while the player chooses: no cold start on sitting down
      net.warm()
      wallet = await net.wallet()
      if (!alive) return
      // a figure no longer wearable falls back to the one worn, then the Stranger
      const c = CATALOG.find((i) => i.id === chosen)
      if (!c || !has(c)) chosen = CATALOG.find((i) => i.id === wallet!.figure && has(i))?.id ?? 'stranger'
      if (wallet.seatedAt) {
        // a seat left behind by a closed app is given up, never returned to (the owner)
        clearing = true
        show()
        wallet = await giveUpOldSeat(net, wallet, (msg) => { status.textContent = msg }, () => alive)
        clearing = false
        if (!alive) return
      }
      status.textContent = seatNote(wallet)
      show()
    } catch (e) {
      if (!alive) return
      status.textContent = 'Could not reach the online server. Check your connection and try again.'
      console.error(e)
    }
  }
  void load()

  const preview = figurePreview(canvas)
  show(true)
  const keys = (ev: KeyboardEvent) => {
    if (ev.key !== 'Escape') return
    if (!storeSlot.hidden) storeSlot.hidden = true
    else go('/tour/online')
  }
  document.addEventListener('keydown', keys)
  return () => {
    alive = false
    if (rolling) clearTimeout(rolling)
    preview.stop()
    document.removeEventListener('keydown', keys)
  }
}

/**
 * One figure, alive, on a strip of felt: the table's half-size images (the
 * apps carry only those), its face running, a small loop of its own every few
 * seconds, and a nod when it is chosen.
 */
function figurePreview(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')!
  const loaded = new Map<string, Promise<PuppetPlayer>>()
  let current: PuppetPlayer | null = null
  let want = ''
  let raf = 0
  let last = performance.now()
  let nextFidget = performance.now() + 3500
  const still = !!store.get().settings.reduceMotion

  const play = (p: PuppetPlayer, names: string[]) => {
    const name = names.find((n) => p.has(n))
    if (name && !still) p.play(name)
  }
  const fidget = (p: PuppetPlayer) => {
    const list = p.entry.anim.fidgets ?? []
    if (list.length) play(p, [list[Math.floor(Math.random() * list.length)]])
  }

  function frame(now: number) {
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    if (current) {
      if (!still) current.update(dt)
      if (now > nextFidget) { fidget(current); nextFidget = now + 4000 + Math.random() * 3500 }
      draw(current)
    }
    raf = requestAnimationFrame(frame)
  }

  function draw(p: PuppetPlayer) {
    const dpr = window.devicePixelRatio || 1
    const w = canvas.clientWidth, ht = canvas.clientHeight
    if (!w || !ht) return
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(ht * dpr)) {
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(ht * dpr)
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    // the seat from just over the head to a little below the table's edge
    const line = p.puppet.rig.tableLine
    const box = [110, 70, 880, line + 120 - 70]
    const k = Math.min(canvas.width / box[2], canvas.height / box[3])
    let view: Mat = translate((canvas.width - box[2] * k) / 2, canvas.height - box[3] * k)
    view = mul(view, scale(k, k))
    view = mul(view, translate(-box[0], -box[1]))
    ctx.imageSmoothingQuality = 'high'
    ctx.save()
    p.puppet.paint(ctx, view)
    // the table's edge and felt over the body below it, then whatever rests on the table again
    ctx.setTransform(view[0], view[1], view[2], view[3], view[4], view[5])
    const rail = ctx.createLinearGradient(0, line - 4, 0, line + 26)
    rail.addColorStop(0, '#6b4220'); rail.addColorStop(0.45, '#9a6534'); rail.addColorStop(1, '#3d2410')
    ctx.fillStyle = rail
    ctx.fillRect(-2000, line - 4, 5100, 30)
    const felt = ctx.createLinearGradient(0, line + 26, 0, line + 200)
    felt.addColorStop(0, '#1f5a3a'); felt.addColorStop(1, '#143d27')
    ctx.fillStyle = felt
    ctx.fillRect(-2000, line + 26, 5100, 400)
    ctx.beginPath()
    ctx.rect(-2000, line - 4, 5100, 600)
    ctx.clip()
    p.puppet.paint(ctx, view, true)
    ctx.restore()
  }

  raf = requestAnimationFrame(frame)
  return {
    show(puppet: string, accent: string, greet: boolean) {
      const key = `${puppet}:${wearsColour(puppet) ? accent : ''}`
      want = key
      const entry = PUPPETS[puppet]
      if (!entry) return
      if (!loaded.has(key)) loaded.set(key, PuppetPlayer.load(entry, true, false, accent))
      loaded.get(key)!.then((p) => {
        if (want !== key) return
        const fresh = current !== p
        current = p
        if (greet || fresh) play(p, ['win_small', ...(p.entry.anim.fidgets ?? [])])
        nextFidget = performance.now() + 4500
      }).catch((e) => console.warn('figure preview', e))
    },
    stop() { cancelAnimationFrame(raf); current = null },
  }
}
