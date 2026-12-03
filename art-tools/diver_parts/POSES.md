# The Diver (the beta testers' figure): every pose, and the prompts

The beta testers' figure (the owner, 3 December 2026): granted on the server to every account that plays online while testing is on, kept after launch, never sold. "Went down first." The first men down in brass: the standard diving dress of the 1840s, the Deane brothers' helmet sealed to a suit (the Deanes found the Mary Rose in 1836; Victorian divers such as Alexander Lambert went down for sunken gold). He is nobody in particular: no face shows behind the glass, so he is a mystery and a likeness of no one. Historical dress, public domain; no maker's plate, no lettering. An ONLINE avatar (given to the beta testers, never sold), never at the campaign's tables: three-quarter, facing the viewer's right, mirrored as the seat needs, drawn over the Stranger's poses so its rig is reused.

**Rule 3 governs everything it does:** an online avatar's movements have ZERO correlation with the player's cards, so it has NO tells. Sheet A is the poker actions and sheet B the public beats (what everyone at the table already saw); sheet C is a COSMETIC loop played at random. Its hands are empty in every pose: the game moves the cards and chips.

| # | Pose | Tag |
|---|---|---|
| A1 | Rest: forearms on the table's edge, hands apart | IDLE |
| A2 | Peeking at the cards (right hand) | MECH |
| A3 | Check: two fingers tap the felt | MECH |
| A4 | Call: right hand pushes forward along the felt | MECH |
| A5 | Bet: leans in, right hand pushed well forward | MECH |
| A6 | Fold: a small push of the hand | MECH |
| B1 | All in: both hands push forward together | MECH |
| B2 | Show: right hand turns palm up | MECH |
| B3 | Big win (`win_big`) | BEAT |
| B4 | Crushing loss (`lose_big`) | BEAT |
| B5 | Heads up: leaning in on both forearms | BEAT |
| B6 | Talking: a hand raised, palm open | BEAT |
| C1 | Wipes the fogged front window | LOOP |
| C2 | Taps the valve, a few bubbles rise | LOOP |
| C3 | Knocks on the helmet to clear an ear | LOOP |
| C4 | Gives a wing nut a turn | LOOP |
| C5 | Settles the air hose on his shoulder | LOOP |
| C6 | Glances round the room | LOOP |

## Prompts

One fresh ChatGPT chat for all four prompts. The character sheet prompt attaches TWO images, in this order: the Stranger's character sheet (`art-tools/avatar_parts/sources/stranger_sheet.png`) and its pose sheet A (`art-tools/avatar_parts/sources/poses_a.png`). Each pose sheet prompt attaches THIS character's own character sheet, its own pose sheet A once it exists (for B and C), and LAST the Stranger's pose sheet WITH THE SAME LETTER (`art-tools/avatar_parts/sources/poses_a.png`, `poses_b.png`, `poses_c.png`), so every pose lands where the Stranger's did and its rig fits. Save the four results in `art-tools/diver_parts/sources/` as `diver_sheet.png`, `poses_a.png`, `poses_b.png`, `poses_c.png`.

### Character sheet

```
Character sheet for 2D animation rigging: the Diver, a player at an online poker table. Copy the LAYOUT of the FIRST attached sheet (the Stranger's character sheet: what goes where, and the size of every piece) and its STYLE: take NOTHING of the Stranger's look.

The Diver: a Victorian deep-sea diver in the standard diving dress of the 1840s, the first men to go down in brass. A big round COPPER helmet, its dome warm reddish copper, its fittings brass: a round front window framed in a thick brass ring, and a smaller round window on each side behind a brass grille of three bars; a short hose fitting at the back of the helmet and a small brass valve on its side. The helmet sits on a copper breastplate that covers the shoulders and upper chest, fastened to the suit's collar by a ring of brass wing nuts. Behind the front window there is NO face: deep blue-green glass with one curved white highlight across it, and behind it only two small pale glints where the eyes would be. A heavy diving suit of tan rubberised canvas, creased and patched, with thick dark rubber cuffs at the wrists; weathered bare hands. A length of grey air hose loops over his left shoulder and down behind his back. Broad-shouldered, steady and calm. Copper and brass are flat bands of colour with a few hard highlights, NEVER shiny 3D metal. A mystery, never menacing: NOT a robot, NOT a monster.

Pure white background (#FFFFFF). Every piece separate, with a closed dark outline and a wide gap all round it; nothing touches or overlaps. No text, no labels, no frames, no cast shadows.

The angle: a gentle three-quarter view, turned about 25 degrees from front-on, facing the viewer's right, EXACTLY the Stranger's angle. Both shoulders clearly visible. NOT profile.

Draw, all facing the viewer's right, at the same size as the Stranger's pieces:
- Finished heads, with the collar: level; tilted down toward the table; tilted up; turned toward the viewer
- The torso: no head, cut off straight below the waist, the upper arms down to the elbows; NO forearms, NO hands
- Two forearms in the sleeves with the weathered bare hands with dark rubber cuffs at the wrists, lying on a table, pointing toward its centre, open at the elbow end
- The front window's glass on its own, dark with its highlight and the two glints; the same glass fogged white; and the helmet on its own
- A round portrait for a nameplate: the head and shoulders inside a circle, facing the viewer's right
- Four seated reference poses, waist up behind the curved edge of a round green poker table, forearms resting on its edge, hands apart, in the SAME four poses as the Stranger's: level; looking down at the felt; touching two fingers to the brass rim of the front window, a diver's salute; leaning back, settled

STYLE, the most important rule: match the attached sheets of the Stranger (the game's default online player) exactly: the same inked GRAPHIC-NOVEL style, halfway between a bright cartoon and a dark painted illustration. Take NOTHING of the Stranger's look: no charcoal coat, no teal scarf, no faceless shadow, unless told. What makes that style, and this drawing must have all of it: a thick, dark, inked outline of even weight round every shape; flat cel shading in three or four HARD-EDGED tones, the shadows deep and covering a good part of each form; a little rough, dry-brush texture inside the shadows only; muted colour, never glossy (gold, diamond and money are drawn as flat bands of colour with a few hard highlights, never shiny 3D). NO airbrush, NO soft gradients, NO smooth 3D rendering, NO glossy highlights. Big clear readable shapes and a silhouette that reads at a tiny size; grown-up proportions, never chibi, never cute. A neutral light that sits in any room: a soft warm key light and a cool rim light, laid in as flat bands of colour. NOT a children's cartoon, NOT toy-like, NOT photoreal, NOT a 3D render.
```

### Pose sheet A

```
Character pose sheet for 2D animation reference: the Diver, exactly as on the attached character sheet (a Victorian deep-sea diver in a big round copper helmet with brass fittings, a round front window framed in brass and a small grilled window at each side, bolted to a copper breastplate; behind the glass NO face, only dark blue-green glass with a curved highlight and two small pale glints for eyes; a patched tan canvas diving suit with dark rubber cuffs, weathered bare hands, a loop of grey air hose over the left shoulder, colours, line weight, graphic-novel style).

Draw 6 poses in a grid, 3 across and 2 down, in this order. Every pose: waist up, seated behind the curved edge of a round green poker table, three-quarter view facing the viewer's right, the same size, in the same place in its cell, with the table edge at the same height in every cell. Leave a little white between him and the cell's edges, the top of his helmet included: nothing of him is cut off. Nothing below the table edge. No chair: nothing at all behind him, just white.

IMPORTANT for every pose: the arm that the pose does not mention stays EXACTLY as in pose 1, same position, same hand. Behind the front window there is NO face in any pose: only the dark blue-green glass, its highlight and two small pale glints for eyes. The helmet turns and tilts a little with his head (a cartoon's licence: a real one was bolted down). COPY EACH POSE FROM THE LAST ATTACHED IMAGE, THE STRANGER'S POSE SHEET, EXACTLY: the same body position, the same arm and hand placement, the same head angle, at the same size and in the same place in its cell, with the table edge at the same height. Only the character is changed. Keep EXACTLY the inked graphic-novel style of the attached sheets: thick, even, dark outlines; flat, hard-edged cel shading in three or four tones with deep shadows; a little dry-brush texture in the shadows only; muted colour; a soft warm key light and a cool rim light as flat bands. NO airbrush, NO soft gradients, NO glossy 3D look; NOT a children's cartoon, NOT cute.

1. At rest: both forearms lying along the table's edge, the weathered bare hands with dark rubber cuffs at the wrists resting on the felt in front, a hand's width apart, relaxed and NOT touching, NOT laced, NOT overlapping; head level
2. Peeking at the cards: the right hand cupped low over the felt in front, thumb lifted a little, as if shielding something small; head tilted down
3. Checking: two fingers of the right hand tapping the felt
4. Calling: the right hand flat, fingertips leading, pushing forward along the felt
5. Betting: leaning in, the right hand pushed well forward along the felt
6. Folding: a small push of the right hand toward the middle of the table, palm down

No cards and no chips anywhere: the hands are empty. Pure white background around each pose; poses do not touch. No text, no numbers, no labels. No face behind the glass, no maker's plate or lettering, no knife, no fish, no water, no chair, no cards, no chips.
```

### Pose sheet B

```
Character pose sheet for 2D animation reference: the Diver, exactly as on the attached sheets, drawn to match the attached pose sheet: same size, same angle, same place in each cell, same table edge height, same big round copper helmet with brass fittings, the round front window and the grilled side windows, the copper breastplate and its ring of wing nuts, the dark glass with two pale glints and NO face, the patched tan canvas suit with dark rubber cuffs, the loop of grey air hose over the left shoulder.

Draw 6 poses, 3 across and 2 down, in this order. Every pose: waist up, behind the curved edge of a round green poker table, three-quarter view facing the viewer's right, no chair, nothing behind him, nothing of him cut off by the cell's edge. Nothing below the table edge. The arm a pose does not mention stays EXACTLY as in the at-rest pose (hands resting apart). Behind the front window there is NO face in any pose: only the dark blue-green glass, its highlight and two small pale glints for eyes. The helmet turns and tilts a little with his head (a cartoon's licence: a real one was bolted down). COPY EACH POSE FROM THE LAST ATTACHED IMAGE, THE STRANGER'S POSE SHEET, EXACTLY: the same body position, the same arm and hand placement, the same head angle, at the same size and in the same place in its cell, with the table edge at the same height. Only the character is changed. Keep EXACTLY the inked graphic-novel style of the attached sheets: thick, even, dark outlines; flat, hard-edged cel shading in three or four tones with deep shadows; a little dry-brush texture in the shadows only; muted colour; a soft warm key light and a cool rim light as flat bands. NO airbrush, NO soft gradients, NO glossy 3D look; NOT a children's cartoon, NOT cute.

1. All in: both hands pushing forward along the felt together, leaning in
2. Showing: the right hand turning palm up from the felt, as if turning something over
3. A big win: both fists raised above the shoulders, a burst of round bubbles rising from the valve on the side of the helmet, the two eye glints bright
4. A crushing loss: head bowed, the right palm flat against the front window, the glass fogged grey, the left hand flat on the felt
5. Down to two players: leaning in on both forearms, head level, the front window toward the viewer
6. Talking: the right hand raised a little, palm open

No cards and no chips anywhere: the hands are empty. Pure white background around each pose; poses do not touch. No text, no numbers, no labels. No face behind the glass, no maker's plate or lettering, no knife, no fish, no water, no chair, no cards, no chips.
```

### Pose sheet C

```
Character pose sheet for 2D animation reference: the Diver, exactly as on the attached sheets, drawn to match the attached pose sheet: same size, same angle, same place in each cell, same table edge height, same big round copper helmet with brass fittings, the round front window and the grilled side windows, the copper breastplate and its ring of wing nuts, the dark glass with two pale glints and NO face, the patched tan canvas suit with dark rubber cuffs, the loop of grey air hose over the left shoulder.

Draw 6 poses, 3 across and 2 down, in this order. Every pose: waist up, behind the curved edge of a round green poker table, three-quarter view facing the viewer's right, no chair, nothing behind him, nothing of him cut off by the cell's edge. Nothing below the table edge. The arm a pose does not mention stays EXACTLY as in the at-rest pose (hands resting apart). Behind the front window there is NO face in any pose: only the dark blue-green glass, its highlight and two small pale glints for eyes. The helmet turns and tilts a little with his head (a cartoon's licence: a real one was bolted down). COPY EACH POSE FROM THE LAST ATTACHED IMAGE, THE STRANGER'S POSE SHEET, EXACTLY: the same body position, the same arm and hand placement, the same head angle, at the same size and in the same place in its cell, with the table edge at the same height. Only the character is changed. Keep EXACTLY the inked graphic-novel style of the attached sheets: thick, even, dark outlines; flat, hard-edged cel shading in three or four tones with deep shadows; a little dry-brush texture in the shadows only; muted colour; a soft warm key light and a cool rim light as flat bands. NO airbrush, NO soft gradients, NO glossy 3D look; NOT a children's cartoon, NOT cute.

1. Wiping the front window with the side of the right hand, the glass fogged white round its edges
2. Tapping the brass valve on the side of the helmet with two fingers of the right hand, three small round bubbles rising from it
3. Knocking twice on the side of the helmet with a knuckle of the right hand, the helmet tilted, as if clearing water from an ear
4. Giving a brass wing nut at the collar a turn with the right hand, checking the seal
5. Settling the loop of grey air hose on the left shoulder with the right hand
6. Glancing round the room: helmet turned away toward the left of the picture; arms as at rest

No cards and no chips anywhere: the hands are empty. Pure white background around each pose; poses do not touch. No text, no numbers, no labels. No face behind the glass, no maker's plate or lettering, no knife, no fish, no water, no chair, no cards, no chips.
```
