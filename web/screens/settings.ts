import { STORY, TABLE_BY_ID } from '../../src/content.js'
import { beginAgain, canBeginAgain } from '../../src/tour.js'
import { marksForCareer } from '../../src/marks.js'
import type { Pace, DialogueLevel, Settings } from '../../src/save.js'
import * as store from '../store.js'
import * as cloudsave from '../online/cloudsave.js'
import { h, go, ask, sleep } from '../dom.js'
import { header } from './shared.js'
import * as sound from '../sound.js'
import { ACCENTS, type AccentName } from '../puppet/accent.js'
import { SITE_URL } from '../online/config.js'
import { deleteAccount, existingAccount } from '../online/net.js'
import { firstName } from '../online/names.js'
import { keepSection } from './online-keep.js'
import { reminderSetting } from './online-remind.js'

type Flag = 'reduceMotion' | 'fastForward' | 'largeText' | 'sound' | 'log' | 'shareStats'

/** A switch for one setting, saved as it is flipped. Shared with the table's menu. */
export function toggleSetting(label: string, hint: string, key: Flag, after?: (on: boolean) => void): HTMLElement {
  const input = h('input', { type: 'checkbox', checked: store.get().settings[key] }) as HTMLInputElement
  input.addEventListener('change', () => {
    store.update((x) => { x.settings[key] = input.checked })
    store.applySettings()
    after?.(input.checked)
  })
  return h('label', { class: 'setting' }, input, h('span', null, h('b', null, label), h('small', null, hint)))
}

/** One of a few choices for a setting, as a row of buttons. Shared with the table's menu. */
export function choiceSetting<K extends 'pace' | 'dialogue'>(
  label: string, hint: string, key: K, options: [Settings[K], string][], after?: (v: Settings[K]) => void,
): HTMLElement {
  const now = store.get().settings[key]
  const row = h('div', { class: 'segmented', role: 'radiogroup', 'aria-label': label },
    options.map(([v, text]) => {
      const b = h('button', { type: 'button', role: 'radio', 'aria-checked': String(now === v), class: now === v ? 'on' : '' }, text)
      b.addEventListener('click', () => {
        store.update((x) => { x.settings[key] = v })
        for (const o of row.children) { o.classList.remove('on'); o.setAttribute('aria-checked', 'false') }
        b.classList.add('on')
        b.setAttribute('aria-checked', 'true')
        after?.(v)
      })
      return b
    }))
  return h('div', { class: 'setting stacked' }, h('b', null, label), hint ? h('small', null, hint) : null, row)
}

export const PACES: [Pace, string][] = [['unhurried', 'Unhurried'], ['normal', 'Normal'], ['brisk', 'Brisk']]
export const DIALOGUE_LEVELS: [DialogueLevel, string][] = [['all', 'All'], ['less', 'Less'], ['story', 'Story'], ['off', 'Off']]
export const DIALOGUE_HINT = 'Table talk: banter, asides, the words that go in with the chips. Story keeps only what the tour needs; Off says nothing at all.'
export const LOG_HINT = 'The play-by-play beside the table.'

/** A computer, not a phone: the log is offered only where there is a mouse and room for it. */
export const canLog = (): boolean => matchMedia('(hover: hover) and (pointer: fine)').matches

/**
 * Settings (BUILD-PLAN screen 10). Only controls that do something today:
 * sound is cards and chips, so there is one volume, not a music slider
 * pretending there is music.
 */
export function settingsScreen(root: HTMLElement): void {
  const save = store.get()
  const s = save.settings

  const toggle = (label: string, hint: string, key: Flag) => toggleSetting(label, hint, key, (on) => {
    if (key === 'sound') {
      volume.disabled = !on
      if (on) sound.chips(3)
    }
  })

  // Hear it as you set it: a few chips land at the new level.
  const volume = h('input', {
    type: 'range', min: '0', max: '100', step: '5', value: String(Math.round(s.volume * 100)),
    class: 'volume', 'aria-label': 'Volume', disabled: !s.sound,
  }) as HTMLInputElement
  volume.addEventListener('change', () => {
    store.update((x) => { x.settings.volume = Number(volume.value) / 100 })
    store.applySettings()
    sound.chips(3)
  })

  const colour = colourPicker()
  // the account's ID and deletion, drawn again once Keep your account signs in or switches
  let account = onlineAccount()
  const keep = keepSection(() => { const next = onlineAccount(); account.replaceWith(next); account = next })

  const nameInput = h('input', { type: 'text', maxlength: '14', value: save.player?.name ?? '', 'aria-label': 'Your first name', autocapitalize: 'words' }) as HTMLInputElement
  nameInput.addEventListener('change', () => {
    // a first name only, as the invitation asks: it is what other players see online
    const name = firstName(nameInput.value)
    if (!name || !save.player) { nameInput.value = save.player?.name ?? ''; return }
    nameInput.value = name
    store.update((x) => { if (x.player) x.player.name = name })
  })

  // Begin again: the owner's prestige. Once the finale is won, the tour goes
  // back to the first table and nothing won is taken away (tour.ts beginAgain).
  const again = h('button', { type: 'button' }, 'Begin again')
  again.addEventListener('click', async () => {
    const s = store.get()
    const seat = s.active?.mode === 'tour' ? TABLE_BY_ID[s.active.table]?.name : null
    if (!await ask(`Begin the tour again from the first table? Every table after it is sealed again, and each one will take your measure as it did the first time. You play it through as the Revenant, the Stranger come back.${seat ? ` Your seat at ${seat} is given up.` : ''} Everyone you have beaten, every figure, every mark and every open table stays yours.`, 'Begin again')) return
    store.update((x) => { beginAgain(x) })
    for (const id of marksForCareer(store.get())) store.earnMark(id, null)
    store.flush()
    go('/invite')
  })

  const erase = h('button', { type: 'button', class: 'danger' }, 'Forget everything')
  erase.addEventListener('click', async () => {
    // the account's copy goes too (online/cloudsave.ts): the fresh save replaces it
    const kept = !!store.get().cloud && !!(await existingAccount().catch(() => null))
    if (!await ask(`Erase your whole Invitational — every table, every name, every line in the ledger?${kept ? ' The copy kept with your online account is replaced too.' : ''} This cannot be undone.`, 'Forget everything')) return
    store.erase()
    cloudsave.push()
    go('/')
  })

  root.append(h('div', { class: 'screen settings-screen' },
    header('Settings'),
    h('div', { class: 'settings-body' },
      !store.isDurable()
        ? h('p', { class: 'warning' }, 'This browser is not letting the game save. Progress will last until the page is closed.')
        : null,
      save.player ? h('label', { class: 'setting stacked' }, h('b', null, 'Your first name, as signed'), h('small', null, 'Other players see it at online tables.'), nameInput) : null,
      h('div', { class: 'setting stacked' }, h('b', null, 'Your colour'), h('small', null, 'A colour of your own.'), colour),
      choiceSetting('Table pace', 'How quickly the table is shown to you. It never changes how a hand plays.', 'pace', PACES),
      choiceSetting('Dialogue', DIALOGUE_HINT, 'dialogue', DIALOGUE_LEVELS),
      toggle('Sound', 'Cards dealt, chips pushed, the knock of a check.', 'sound'),
      h('label', { class: 'setting stacked' }, h('b', null, 'Volume'), volume),
      toggle('Fast-forward', 'Offer a fast-forward once you are out of a hand. Stops by itself at the showdown.', 'fastForward'),
      toggle('Larger text', 'Everything a size bigger.', 'largeText'),
      toggle('Reduce motion', 'No sliding, fading or glowing.', 'reduceMotion'),
      canLog() ? toggle('Log', LOG_HINT, 'log') : null,
      keep,
      account,
      reminderSetting(),
      toggle('Share play statistics', 'Anonymous counts of how the game is played (tables tried, time played), so it can be balanced. Never your cards or anything personal.', 'shareStats'),
      save.player && canBeginAgain(save) ? h('div', { class: 'setting stacked' }, h('b', null, 'Begin again'),
        h('small', null, 'You have won the last table. Go back to the first as the Revenant, keeping everyone you have beaten, every figure and every mark.'), again) : null,
      save.player ? h('div', { class: 'setting stacked danger-zone' }, h('b', null, 'Start over'),
        h('small', null, 'Tear up the invitation and erase the whole Invitational, every name and mark with it. Online chips and figures are not touched.'), erase) : null)))
}

export function aboutScreen(root: HTMLElement): void {
  root.append(h('div', { class: 'screen about-screen' },
    header('About'),
    h('div', { class: 'about-body' },
      h('p', { class: 'brand' }, 'Legends Poker'),
      h('h2', null, 'Death’s Invitational'),
      h('p', { class: 'epigraph' }, STORY.epigraph),
      h('p', null, 'A single-player Texas Hold’em tour of eight tables of legends from history, myth and literature, with one dealer at every one of them. A spiritual successor to Imagine Poker (Candywriter, 2008).'),
      h('p', null, 'Made by one person, on no budget. This is a work in progress: the characters are names and words for now, and faces come later.'),
      h('h3', null, 'The legends'),
      h('p', null, 'Every character is a public-domain figure: people from history, figures of myth and folklore, and characters from literature old enough to belong to everyone. None is drawn from any film, show or modern book.'),
      h('h3', null, 'Built with'),
      h('ul', { class: 'plain-list' },
        h('li', null, h('b', null, 'poker-ts'), ' — the rules of the table. © 2021 Claudijo Borovic, MIT licence.'),
        h('li', null, h('b', null, 'pokersolver'), ' — hand evaluation. © 2016 James Simpson and GoldFire Studios, Inc., MIT licence.')),
      h('p', { class: 'dim small' }, 'Full licence texts ship in node_modules/poker-ts/LICENSE and node_modules/pokersolver/LICENSE.md.'),
      SITE_URL ? h('h3', null, 'Privacy and support') : null,
      SITE_URL ? h('ul', { class: 'plain-list' },
        ...[['Privacy policy', 'privacy.html'], ['Terms of play', 'terms.html'], ['Support', 'support.html'], ['Deleting your online account', 'delete-account.html']]
          .map(([label, path]) => h('li', null, h('a', { href: `${SITE_URL}/${path}`, target: '_blank', rel: 'noopener' }, label)))) : null)))
}

/**
 * The online account on this device, if there is one: its id (what support
 * asks for) and a way to delete it, asked twice. Filled in once the device
 * has looked; nothing shows (and no account is made) when there is none.
 */
function onlineAccount(): HTMLElement {
  const slot = h('div', { class: 'setting stacked', style: 'display:none' })
  void existingAccount().then((uid) => {
    if (!uid) return
    const status = h('small', { 'aria-live': 'polite' })
    const del = h('button', { type: 'button', class: 'danger' }, 'Delete my online account') as HTMLButtonElement
    del.addEventListener('click', async () => {
      // Asked twice in the game's own panel. The button stays off between
      // the two, and the second waits a beat, so a double tap on the first
      // "Delete" lands on nothing instead of on the second.
      del.disabled = true
      let sure = await ask('Delete your online account? Your chips and every figure you own are gone for good. Your campaign on this device is not touched.', 'Delete it', 'Keep it')
      if (sure) {
        await sleep(400)
        sure = await ask('Last chance: this cannot be undone. Delete your online account for good?', 'Delete for good', 'Keep it')
      }
      if (!sure) { del.disabled = false; return }
      status.textContent = 'Deleting…'
      const r = await deleteAccount().catch(() => ({ error: 'offline' }))
      if (r.error) {
        status.textContent = r.error === 'seated' ? 'Leave your table first, then delete.' : 'Could not reach the online server. Try again later.'
        del.disabled = false
        return
      }
      slot.replaceChildren(h('b', null, 'Online account'), h('small', null, 'Deleted. Playing online again starts a new account.'))
    })
    slot.replaceChildren(h('b', null, 'Online account'),
      h('small', null, 'Your account ID, if support asks: ', h('code', null, uid)), del, status)
    slot.removeAttribute('style')
  }).catch(() => {})
  return slot
}

/** The player's colour: free to choose, so their own figure is a little their own (Settings, and Your Account beside the figure). */
export function colourPicker(onPick?: () => void): HTMLElement {
  const s = store.get().settings
  const colour = h('div', { class: 'segmented swatches', role: 'radiogroup', 'aria-label': 'Your colour' },
    (Object.entries(ACCENTS) as [AccentName, (typeof ACCENTS)[AccentName]][]).map(([v, a]) => {
      const on = (s.accent ?? 'teal') === v
      const b = h('button', { type: 'button', role: 'radio', 'aria-checked': String(on), class: on ? 'on' : '', title: a.label },
        h('i', { class: 'swatch', style: `background:${a.swatch}` }), a.label)
      b.addEventListener('click', () => {
        store.update((x) => { x.settings.accent = v })
        for (const o of colour.children) { o.classList.remove('on'); o.setAttribute('aria-checked', 'false') }
        b.classList.add('on')
        b.setAttribute('aria-checked', 'true')
        onPick?.()
      })
      return b
    }))
  return colour
}
