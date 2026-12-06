# Voice lines

Every character's voice is designed with ElevenLabs Voice Design from a written
description (`voices.json`), then every callout and dialogue line is voiced in it
by `voice.mjs`. The game does not play them yet: wiring playback (an `<audio>`
per line, cut under fast-forward, the Dialogue and Sound settings) is the next step.

## Setup, once

1. An ElevenLabs account on a paid plan (Starter or up: the free plan's audio may
   not be used commercially). The whole game is about 130,000 characters.
2. Put the API key in the repo's `.env` (gitignored): `ELEVENLABS_API_KEY=sk_...`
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

Not voiced: stage directions (`[...]`), lines with `{name}`, `{nickname}`,
`{title}` or `{tell}` (filled in at play time), and the mute: the Phoenix, the
Headless Horseman and Cerberus. Narration speaks in Death's voice (`"use": "death"`).

## What to commit

`voices.json`, `overrides.json`, `picked.json` (which voice is whose) and
`web/voice/`. Not `previews/`, `raw/` or `listen.html` (gitignored; they are
yours to listen to and keep).
