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
- Who gets the POV seat: drawn at random with the seats, since a winner now
  waits for the final.
- Every hand face up for the VIEWER, as televised poker does (the owner,
  21 December 2026). The characters still know only their own cards: this is
  drawing only, and `decide()` is never given another seat's hand.
- A small script that takes five ids and a seed and prints the result and
  the best hands, for the episode's script.

**The draw (the owner, 21 December 2026):** the characters are picked at
random, and Claude sets them up in a format that works. Draw the whole
season at once from its own recorded seed, so nobody can say the field was
picked, and publish the schedule: viewers can see who is coming.

**The format: a true tournament (the owner, 21 December 2026).** A winner
waits for the next round, so everyone needs the same number of wins.

- **Weeks 1-5:** 25 characters drawn at random, five tables of five.
- **Week 6:** the five winners at the final.
- **Week 7:** the champion heads up against Death (the owner: yes).
- **Who can be drawn:** 37 regular characters (Jekyll and Hyde counted as
  two), or 40 with the hidden guests, Loki, JFK and the Phoenix. Suggested:
  37, with a guest as a later season's surprise. Not the online money
  figures: they have no dials, tells or lines.
- The second looks, Bertilak (the Green Knight unhelmed) and Sherlock in the
  deerstalker, are NOT in the 37: same dials, so the same player twice.
- The Green Knight's return to his chair 20 hands after a knockout must be
  off, or he gets two lives.
- The 12 regular characters not drawn go into next season's draw first.

The bigger season, which the owner is leaning to (2 of the 37 left out;
Death is then week 11): 35 characters, seven tables; the
seven winners and three best runners-up (last to fall, by hands survived as
a share of their table) make two semi-finals; the top two of each and the
better third make the final. 10 weeks, but harder to follow.

Dropped: winner stays on against four new faces each week (all 37 in 9
weeks), because whoever enters late has fewer tables to win.

**What it is for (the owner, 21 December 2026):** promoting the game before
it is out, and showing every character. All seven opening tables are shown in
week 1, and the two not drawn get a moment in episode 1.

- **The game comes out partway through the season**, once it is ready and the
  videos are getting views, not when the tournament ends. So no episode
  names a release date, and the link (description, pinned comment, end
  screen) goes from wishlist to "play it now" on the day, old videos too.
- The Steam page has to be live before week 1.
- **Shorts too (the owner: yes):** several from each episode (a bad beat, a
  big bluff, a funny line), each linking to the full one. Shorts are
  vertical and the game is landscape only, so they are composed in the edit:
  the figure above, the cards below. The results script should list each
  table's best hands with their hand numbers, to find the clips. No Short
  gives away a winner before its episode airs.
- **Pacing (suggested):** record everything, schedule the first three weekly,
  and go to two a week if views dip in the opening round.
- **Open:** Death as the last opponent is a reveal in the game. Show the
  Death finale, or only tease it?

**Watch for**

- **Betting means free predictions** (comments, a poll, a season's
  leaderboard of best guessers). Real money or prizes would bring in
  gambling law and YouTube's rules: check both first.
- **Record the whole season at once and schedule it** (the owner, 21 December
  2026): one version of the game for every episode, and no weekly work. The
  results then exist before viewers predict, so: draw every seed once, never
  re-roll a dull table, publish a fingerprint (hash) of the seed list, plus a
  long random secret, with episode 1, and reveal both at the end. Whoever
  has seen the results stays out of the predictions. Publish only the first
  round's line-ups; later ones give away who won.
- Keep the hidden guests (Loki, JFK, the Phoenix) out, or accept the spoiler.

**Check before recording**

- **Episode length:** a table runs roughly 50 hands, perhaps a long video at
  normal speed. Film one test table, then choose the pace and the cuts.
- **Voice rights:** the voices are ElevenLabs'. Confirm the plan they were
  made on covers commercial use, YouTube included.
- **YouTube's rules:** read the current policies on AI-generated voices
  (whether a video must say so) and on gambling content (play-money poker
  could draw an age restriction, which would cut the reach).
