# The Card Shark (Steam edition): every pose, and the prompts

The collections spec: "anthropomorphic shark gambler", owned with the Steam game. A gambler first; nothing of any film shark. An ONLINE avatar (Steam), never at the campaign's tables: three-quarter, facing the viewer's right, mirrored as the seat needs, drawn over the Stranger's poses so its rig is reused.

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
| C1 | Tilts the green eyeshade | LOOP |
| C2 | Snaps a sleeve garter | LOOP |
| C3 | Loosens the red tie | LOOP |
| C4 | Grins wide, showing every tooth | LOOP |
| C5 | Rolls his shoulders | LOOP |
| C6 | Glances round the room | LOOP |

## Prompts

One fresh ChatGPT chat for all four prompts. The character sheet prompt attaches TWO images, in this order: the Stranger's character sheet (`art-tools/avatar_parts/sources/stranger_sheet.png`) and its pose sheet A (`art-tools/avatar_parts/sources/poses_a.png`). Each pose sheet prompt attaches THIS character's own character sheet, its own pose sheet A once it exists (for B and C), and LAST the Stranger's pose sheet WITH THE SAME LETTER (`art-tools/avatar_parts/sources/poses_a.png`, `poses_b.png`, `poses_c.png`), so every pose lands where the Stranger's did and its rig fits. Save the four results in `art-tools/card_shark_parts/sources/` as `card_shark_sheet.png`, `poses_a.png`, `poses_b.png`, `poses_c.png`.

### Character sheet

```
Character sheet for 2D animation rigging: the Card Shark, a player at an online poker table. Copy the LAYOUT of the FIRST attached sheet (the Stranger's character sheet: what goes where, and the size of every piece) and its STYLE: take NOTHING of the Stranger's look.

The Card Shark: an anthropomorphic shark, a cardsharp of the old riverboats. A grey-blue shark's head with a pale belly-white jaw, small round black eyes, a broad grin full of neat triangular teeth; his dorsal fin rises through the back of his collar. He wears a green card-dealer's eyeshade, a white shirt with red garters on the sleeves, a striped mustard-and-brown waistcoat, a loose red tie; grey hands with five fingers. Sly and charming, never frightening.

Pure white background (#FFFFFF). Every piece separate, with a closed dark outline and a wide gap all round it; nothing touches or overlaps. No text, no labels, no frames, no cast shadows.

The angle: a gentle three-quarter view, turned about 25 degrees from front-on, facing the viewer's right, EXACTLY the Stranger's angle. Both shoulders clearly visible. NOT profile.

Draw, all facing the viewer's right, at the same size as the Stranger's pieces:
- Finished heads, with the collar: level; tilted down toward the table; tilted up; turned toward the viewer
- The torso: no head, cut off straight below the waist, the upper arms down to the elbows; NO forearms, NO hands
- Two forearms in the sleeves with the grey hands, lying on a table, pointing toward its centre, open at the elbow end
- The eyeshade on its own
- A round portrait for a nameplate: the head and shoulders inside a circle, facing the viewer's right
- Four seated reference poses, waist up behind the curved edge of a round green poker table, forearms resting on its edge, hands apart, in the SAME four poses as the Stranger's: level; looking down at the felt; tilting the eyeshade; leaning back, settled

STYLE, the most important rule: match the attached sheets of the Stranger (the game's default online player) exactly: the same inked GRAPHIC-NOVEL style, halfway between a bright cartoon and a dark painted illustration. Take NOTHING of the Stranger's look: no charcoal coat, no teal scarf, no faceless shadow, unless told. What makes that style, and this drawing must have all of it: a thick, dark, inked outline of even weight round every shape; flat cel shading in three or four HARD-EDGED tones, the shadows deep and covering a good part of each form; a little rough, dry-brush texture inside the shadows only; muted colour, never glossy (gold, diamond and money are drawn as flat bands of colour with a few hard highlights, never shiny 3D). NO airbrush, NO soft gradients, NO smooth 3D rendering, NO glossy highlights. Big clear readable shapes and a silhouette that reads at a tiny size; grown-up proportions, never chibi, never cute. A neutral light that sits in any room: a soft warm key light and a cool rim light, laid in as flat bands of colour. NOT a children's cartoon, NOT toy-like, NOT photoreal, NOT a 3D render.
```

### Pose sheet A

```
Character pose sheet for 2D animation reference: the Card Shark, exactly as on the attached character sheet (a grinning grey-blue shark gambler, a shark's head with a broad toothy grin and small black eyes, his dorsal fin through the back of his collar, in a green card-dealer's eyeshade, a white shirt with garters on the sleeves, a striped waistcoat and a loose red tie, grey hands, colours, line weight, graphic-novel style).

Draw 6 poses in a grid, 3 across and 2 down, in this order. Every pose: waist up, seated behind the curved edge of a round green poker table, three-quarter view facing the viewer's right, the same size, in the same place in its cell, with the table edge at the same height in every cell. Leave a little white between him and the cell's edges, the top of his eyeshade and dorsal fin included: nothing of him is cut off. Nothing below the table edge. No chair: nothing at all behind him, just white.

IMPORTANT for every pose: the arm that the pose does not mention stays EXACTLY as in pose 1, same position, same hand. COPY EACH POSE FROM THE LAST ATTACHED IMAGE, THE STRANGER'S POSE SHEET, EXACTLY: the same body position, the same arm and hand placement, the same head angle, at the same size and in the same place in its cell, with the table edge at the same height. Only the character is changed. Keep EXACTLY the inked graphic-novel style of the attached sheets: thick, even, dark outlines; flat, hard-edged cel shading in three or four tones with deep shadows; a little dry-brush texture in the shadows only; muted colour; a soft warm key light and a cool rim light as flat bands. NO airbrush, NO soft gradients, NO glossy 3D look; NOT a children's cartoon, NOT cute.

1. At rest: both forearms lying along the table's edge, the grey hands resting on the felt in front, a hand's width apart, relaxed and NOT touching, NOT laced, NOT overlapping; head level
2. Peeking at the cards: the right hand cupped low over the felt in front, thumb lifted a little, as if shielding something small; head tilted down
3. Checking: two fingers of the right hand tapping the felt
4. Calling: the right hand flat, fingertips leading, pushing forward along the felt
5. Betting: leaning in, the right hand pushed well forward along the felt
6. Folding: a small push of the right hand toward the middle of the table, palm down

No cards and no chips anywhere: the hands are empty. Pure white background around each pose; poses do not touch. No text, no numbers, no labels. No blood, no gore, no cigar, no chair, no cards, no chips.
```

### Pose sheet B

```
Character pose sheet for 2D animation reference: the Card Shark, exactly as on the attached sheets, drawn to match the attached pose sheet: same size, same angle, same place in each cell, same table edge height, same grey-blue shark head with the toothy grin and small black eyes, the dorsal fin through the collar, the green eyeshade, white shirt with red sleeve garters, striped waistcoat, loose red tie.

Draw 6 poses, 3 across and 2 down, in this order. Every pose: waist up, behind the curved edge of a round green poker table, three-quarter view facing the viewer's right, no chair, nothing behind him, nothing of him cut off by the cell's edge. Nothing below the table edge. The arm a pose does not mention stays EXACTLY as in the at-rest pose (hands resting apart). COPY EACH POSE FROM THE LAST ATTACHED IMAGE, THE STRANGER'S POSE SHEET, EXACTLY: the same body position, the same arm and hand placement, the same head angle, at the same size and in the same place in its cell, with the table edge at the same height. Only the character is changed. Keep EXACTLY the inked graphic-novel style of the attached sheets: thick, even, dark outlines; flat, hard-edged cel shading in three or four tones with deep shadows; a little dry-brush texture in the shadows only; muted colour; a soft warm key light and a cool rim light as flat bands. NO airbrush, NO soft gradients, NO glossy 3D look; NOT a children's cartoon, NOT cute.

1. All in: both hands pushing forward along the felt together, leaning in
2. Showing: the right hand turning palm up from the felt, as if turning something over
3. A big win: both fists raised above the shoulders, the jaw wide open in a huge grin, the eyeshade pushed back
4. A crushing loss: the right hand pulling the eyeshade down over the eyes, the grin gone flat, head bowed, the left hand flat on the felt
5. Down to two players: leaning in on both forearms, head level, the eyeshade toward the viewer
6. Talking: the right hand raised a little, palm open

No cards and no chips anywhere: the hands are empty. Pure white background around each pose; poses do not touch. No text, no numbers, no labels. No blood, no gore, no cigar, no chair, no cards, no chips.
```

### Pose sheet C

```
Character pose sheet for 2D animation reference: the Card Shark, exactly as on the attached sheets, drawn to match the attached pose sheet: same size, same angle, same place in each cell, same table edge height, same grey-blue shark head with the toothy grin and small black eyes, the dorsal fin through the collar, the green eyeshade, white shirt with red sleeve garters, striped waistcoat, loose red tie.

Draw 6 poses, 3 across and 2 down, in this order. Every pose: waist up, behind the curved edge of a round green poker table, three-quarter view facing the viewer's right, no chair, nothing behind him, nothing of him cut off by the cell's edge. Nothing below the table edge. The arm a pose does not mention stays EXACTLY as in the at-rest pose (hands resting apart). COPY EACH POSE FROM THE LAST ATTACHED IMAGE, THE STRANGER'S POSE SHEET, EXACTLY: the same body position, the same arm and hand placement, the same head angle, at the same size and in the same place in its cell, with the table edge at the same height. Only the character is changed. Keep EXACTLY the inked graphic-novel style of the attached sheets: thick, even, dark outlines; flat, hard-edged cel shading in three or four tones with deep shadows; a little dry-brush texture in the shadows only; muted colour; a soft warm key light and a cool rim light as flat bands. NO airbrush, NO soft gradients, NO glossy 3D look; NOT a children's cartoon, NOT cute.

1. Tilting the green eyeshade up a little with two fingers of the right hand
2. Snapping the left sleeve garter with the right hand
3. Loosening the red tie with a finger of the right hand
4. Grinning wide toward the viewer, every tooth showing; arms as at rest
5. Rolling his shoulders back, the dorsal fin rising; hands at the table's edge
6. Glancing round the room: head turned away toward the left of the picture; arms as at rest

No cards and no chips anywhere: the hands are empty. Pure white background around each pose; poses do not touch. No text, no numbers, no labels. No blood, no gore, no cigar, no chair, no cards, no chips.
```
