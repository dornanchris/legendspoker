# YouTube ideas

Ideas for the owner's YouTube channel that use this game. The channel is run
by an agent in Claude on the owner's Windows laptop, which cannot see this
file: paste an entry there to hand it over. Nothing here is started.

## Legends bot royale (the owner, 21 December 2026)

**The idea, as said:** the channel already has the Pounce vs Pray bot
royale; do the same with the poker game. Five characters a week play each
other at one table, with no human seat, from a seed. Viewers bet on who
wins. The winner advances. Rinse and repeat.

**What the game already gives it**

- A table of characters only, played to one winner: `npm run tourney` does
  it now, in the terminal.
- One seed fixes the whole table (cards, decisions, equity), so an episode
  can be replayed exactly, to film it again or prove it was not rigged. Only
  on the same code: record the seed, the seat order and the commit.
- The rooms, puppets, voices and callouts, and different styles of play to
  argue over.

**How five fit (the owner, 21 December 2026): a bot plays the POV seat.**
Four characters sit in the room's chairs and the fifth plays from the
player's own seat, so the table screen is used nearly as it is: no fifth
chair to draw, and the viewer has someone to sit with. The POV character's
face can already sit in the banner's ring (`avatarFace`).

**What is missing**

- That character's brain in the player's seat: `decide()` with their dials,
  in place of the buttons. Filming only, never in the shipped game.
- The seat must be treated as a character, not as the player: today the
  cast reads the player's habits harder than each other's, lines are said to
  "Stranger", respect and marks are earned, and the hidden events trigger
  from it. All of that off, or the POV seat plays a different game.
- The table must play on to a winner when the POV character is knocked out.
- Who gets the POV seat: last week's winner is the natural pick (follow the
  champion).
- Every hand face up for the VIEWER, as televised poker does (the owner,
  21 December 2026). The characters still know only their own cards: this is
  drawing only, and `decide()` is never given another seat's hand.
- A small script that takes five ids and a seed and prints the result and
  the best hands, for the episode's script.

**The draw (the owner, 21 December 2026):** the characters are picked at
random, and Claude sets them up in a format that works. Draw the whole
season at once from its own recorded seed, so nobody can say the field was
picked, and publish the schedule: viewers can see who is coming.

**Formats (Claude's to set; winner stays is the suggestion)**

- **Winner stays:** the winner meets four new faces each week. The 37
  characters who are not Death or a hidden guest fill exactly 9 weeks
  (5 + 8 x 4); week 10 is the champion heads up against Death. Simple to
  follow, but whoever enters late has fewer tables to win.
- **Bracket:** five tables of five, then the five winners at a final: 25
  characters, 6 weeks. Fairer, and a proper final.

**Watch for**

- **Betting means free predictions** (comments, a poll, a season's
  leaderboard of best guessers). Real money or prizes would bring in
  gambling law and YouTube's rules: check both first.
- Choose the seed AFTER predictions close, from something public nobody
  controls. Otherwise whoever runs it can know, or pick, the winner.
- Keep the hidden guests (Loki, JFK, the Phoenix) out, or accept the spoiler.
