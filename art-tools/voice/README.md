# Voice lines

Every character's voice is designed with ElevenLabs Voice Design from a written
description (`voices.json`), then every callout and dialogue line is voiced in it
by `voice.mjs`. The game plays them (`web/sound.ts`): a line's clip starts as its
bubble goes up, the bubble and the mouth last as long as the clip, one voice at a
time, cut (never sped up) under fast-forward, silent with Sound off and wherever
the Dialogue setting hides the line. `web/voice/index.json`, rewritten after every
`lines` run (or `npm run voice -- index`), tells the game which clips exist and how
long each is; it is bundled, the clips are fetched (and copied into dist/).
`sounds.json`'s "table" holds the table's own sounds (a check's knock, a fold,
chips, cards), played in place of the synthesised ones, except the chips and
the rake: the owner preferred the synthesised chips (`SYNTH_ONLY` in
web/sound.ts), so those recordings are made but not played.
In the app, Capacitor serves the clips with status 0 (media gets a plain
URLResponse); the loader takes a status 0 with a body.

## Setup, once

1. An ElevenLabs account on a paid plan (Starter or up: the free plan's audio may
   not be used commercially). The whole game is about 130,000 characters.
2. Put the API key in the repo's `.env` (gitignored): `ELEVENLABS_API_KEY=sk_...`
   A restricted key needs Text to Speech, Sound Effects (the mute's noises) and the
   voice permissions (designing, saving and deleting voices). User: Read is
   optional; without it the tool cannot see the credits left.
3. ffmpeg on the PATH (required to voice lines: it trims the silence from both
   ends of every clip, makes it mono MP3 at 32 kbps, and runs the effects for the
   Robot, the Martian, Davy Jones...). On a Mac: `brew install ffmpeg`; on
   Windows: `winget install ffmpeg`. Open a new terminal afterwards.
4. `npm run voice -- check`: free, no ElevenLabs. It runs a test tone through the
   trim and every voice's effect and prints each one's length (about a second
   each). If it says "ffmpeg is ready", everything below will work.

## Casting a character

```
npm run voice -- design dracula      # three previews; listen in art-tools/voice/listen.html
npm run voice -- design dracula      # again for three more, until one is right
npm run voice -- pick dracula 4      # keep #4: it is saved to your ElevenLabs voices
npm run voice -- say dracula "Raise. A host must be generous."   # try a line
```

listen.html plays everything: open it straight from the folder. Served over
http, it needs `web/voice/` at `../../web/voice/` beside it, or no line plays.

Not right after a few rounds? Edit his `description` in `voices.json` and design
again. Never name a real person or actor in a description: describe the voice
(rule 5 for sound; ASSETS.md). `design all --go` does every voice not yet picked.

## Voicing the lines

```
npm run voice -- lines dracula           # dry run: how many clips, how much credit
npm run voice -- lines dracula --go      # make them: web/voice/dracula/*.mp3
npm run voice -- lines all --callouts --go
npm run voice -- status                  # every character at a glance
```

- Clips are named by line: `web/voice/<speaker>/<line id>.mp3` for dialogue,
  `<pool>.<n>.mp3` for callouts (`raise.1` is the second raise). The manifest
  (`web/voice/manifest.json`) also keeps each line's text.
- Unchanged lines are skipped; an edited line in `data/` is redone on the next run.
  Since the dialogue is still a draft, voice the callouts first.
- **Directing a line:** `overrides.json` gives any line different spoken text, the
  place for v3 audio tags (`[laughs]`, `[whispers]`, `[sighs]`, `[pause]`). Never
  put them in `data/`: they would show in the bubble.
- **A bad take:** `npm run voice -- redo dracula/raise.1` asks for a new read of
  that line (each read comes out different). The keys are shown in listen.html.
- **Changing an effect** (`fx` in `voices.json`) or the finish (`defaults.finish`:
  bitrate, sample rate, how much silence is trimmed) re-runs ffmpeg over the raw
  clips in `raw/`, for no credit. ElevenLabs sends 128 kbps (`output_format`),
  kept in `raw/`; the game gets 32 kbps mono, about 4 KB a second, so the whole
  game's voices come to roughly 30-40 MB.

## Thirty voices, thirty-eight speakers

The Creator plan keeps 30 voices at a time and the cast has 38, so voices are
**retired** in turn: once every line a voice speaks is voiced (callouts AND
dialogue), `npm run voice -- retire leonidas` deletes it on ElevenLabs and frees
its slot. It refuses while any line is still unvoiced. While picks wait for a
slot, `held.json` keeps them (the owner's choices), and goes once all are saved.
In December 2026 Washington, JFK, Leonidas, the Cyclops, Medusa, Davy Jones,
Merlin, Lancelot and Javert were retired, every line of theirs voiced (and later
narration, for a slot: below). Then
(6 December, the owner's word, 91,652 credits left) everyone else's dialogue was
voiced too, 1,487 lines and about 76,651 characters: every line of the game now has
its clip (3,183 with the table's and the mute's sounds), but for stage directions
and the 18 that fill in a tell's name at play time. The 30 voices still held were
NOT retired, as nothing waits for a slot: they are kept for new takes and for lines
the dialogue edit pass changes (`lines all` voices only what changed).

A retired voice keeps its `voice_id` in `picked.json`, because every clip's hash is
made from it: its clips stay current and nothing is redone. Only a line that
CHANGES needs the voice back, and `lines` then reports it as waiting on a retired
voice. To bring one back, either design and pick a new voice (`design`, `pick`:
every one of its lines is then voiced again, in the new voice, so it stays one
voice), or make an Instant Voice Clone in ElevenLabs from its own clips in `raw/`
(it is our own made voice, not a person's) and put its id in `picked.json` as
`voice_id`, dropping `retired` (every line is voiced again in it, the same way). Retire the
characters with the fewest lines first: they cost least to voice again.

## Plain words, and stand-ins for retired voices

`data/basic.json` holds the plain words anyone says as they act ("Fold.", "I call.");
every character who speaks gets them, keyed `basic_<action>.<n>`, and they are cut at
their first pause when finished (`FIRST_WORDS`: a take of two words often trailed a
second of breath, which kept the voice busy and swallowed the next word).

A retired voice cannot speak a new line. `npm run voice -- clone <id>` makes a
STAND-IN: an Instant Voice Clone of that voice from its own clips in raw/ (our own
designed voice, never a person's), used only for the lines it lacks (their hash stays
the voice's own, so its other clips stay current); `retire <id>` deletes it again once
every line is voiced, and `drop <id>` deletes one that cannot be used. It needs a free
slot: narration's voice was retired for one (6 December 2026, its 11 lines voiced).

**ElevenLabs does not always allow it.** On 6 December 2026 stand-ins for Washington,
JFK, Leonidas and the Cyclops worked; Medusa's was flagged ("This voice requires
verification": someone would have to read a prompt aloud to prove it is their own
voice, which is not ours to do), and the next, Davy Jones's, was refused outright ("This
voice may violate our Terms of Service and has been blocked"). Cloning was stopped
there. Do not try again without the owner's word. So Medusa, Davy Jones, Merlin,
Lancelot and Javert have only the plain words they already said word for word in their
own callouts; the game skips a plain word that has no clip. Giving them the rest means
a new designed voice for each, and every one of their lines voiced again in it.

## Noises for the mute

Cerberus and the Headless Horseman say nothing, but most of their stage directions
make a sound: `sounds.json` gives each such line a prompt for an ElevenLabs sound
effect (a growl, three heads baying, his horse outside, a sword drawn an inch),
made by the same `lines` command into the same place as a voice clip. A line not
listed stays silent, and so does every line of the Phoenix's (the owner). No chip
sounds: the game makes its own. Edit a prompt and the next run makes it again;
`redo cerberus/raise.0` gives another take.

Not voiced: stage directions (`[...]`) without a sound, lines with `{name}`,
`{nickname}`, `{title}` or `{tell}` (filled in at play time), and the Phoenix.
Narration has its own voice (a storyteller, the owner: Death is not the narrator).

## What to commit

`voices.json`, `overrides.json`, `sounds.json`, `picked.json` (which voice is whose),
`held.json` while there is one, and
`web/voice/`. Not `previews/`, `raw/` or `listen.html` (gitignored; they are
yours to listen to and keep).
