# The Miser (Fortune, 5,000,000 chips): every pose, and the prompts

The collections spec: "wealth hoarder developing dragon scales". The owner's call (1 December 2026): the WHOLE dragon, not a man half turned. Fafnir of the Eddas, who became a dragon to lie on his hoard: a wingless wyrm of the old Norse kind, sitting at the table like any player, in a miser's threadbare coat; nothing of any modern dragon (no winged red-gold dragon on a heap of gold). An ONLINE avatar (Fortune), never at the campaign's tables: three-quarter, facing the viewer's right, mirrored as the seat needs, drawn over the Stranger's poses so its rig is reused.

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
| C1 | Rubs his hands together | LOOP |
| C2 | Counts on his claws | LOOP |
| C3 | Breathes out a curl of smoke | LOOP |
| C4 | Checks the ring of keys | LOOP |
| C5 | Hunches lower, guarding the table | LOOP |
| C6 | Glances side to side, suspicious | LOOP |

## Prompts

One fresh ChatGPT chat for all four prompts. The character sheet prompt attaches TWO images, in this order: the Stranger's character sheet (`art-tools/avatar_parts/sources/stranger_sheet.png`) and its pose sheet A (`art-tools/avatar_parts/sources/poses_a.png`). Each pose sheet prompt attaches THIS character's own character sheet, its own pose sheet A once it exists (for B and C), and LAST the Stranger's pose sheet WITH THE SAME LETTER (`art-tools/avatar_parts/sources/poses_a.png`, `poses_b.png`, `poses_c.png`), so every pose lands where the Stranger's did and its rig fits. Save the four results in `art-tools/the_miser_parts/sources/` as `the_miser_sheet.png`, `poses_a.png`, `poses_b.png`, `poses_c.png`.

### Character sheet

```
Character sheet for 2D animation rigging: the Miser, a player at an online poker table. Copy the LAYOUT of the FIRST attached sheet (the Stranger's character sheet: what goes where, and the size of every piece) and its STYLE: take NOTHING of the Stranger's look.

The Miser: a WHOLE dragon, old and miserly, built like a man from the waist up and sitting at the table like any player: Fafnir, who became a dragon to guard his hoard. A long dragon's head on a short scaly neck: a long snout with flared nostrils, a thin, tight-lipped mouth with a few teeth showing at the corner, heavy brows, yellow eyes with slit pupils, two long horns swept back from the brow, a low crest of short spines down the back of the neck, and a thin, straggly grey beard of whiskers at the chin, like an old man's. Dull greyish-green scales, a bronze-gold throat and chest. Thin and a little stooped, bony shoulders. Wingless, like the old Norse dragons, and no tail is seen. He wears a threadbare dark brown coat with patched elbows, a frayed grey scarf, fingerless woollen gloves with his long dark claws poking through; a ring of old iron keys hangs on a cord round his neck. Scales are drawn as big flat overlapping shapes in two or three tones, never fine texture. Greedy and sly, never horrifying, never cute. NOT a man with scales: no human face, no human skin anywhere.

Pure white background (#FFFFFF). Every piece separate, with a closed dark outline and a wide gap all round it; nothing touches or overlaps. No text, no labels, no frames, no cast shadows.

The angle: a gentle three-quarter view, turned about 25 degrees from front-on, facing the viewer's right, EXACTLY the Stranger's angle. Both shoulders clearly visible. NOT profile.

Draw, all facing the viewer's right, at the same size as the Stranger's pieces:
- Finished heads, with the collar: level; tilted down toward the table; tilted up; turned toward the viewer
- The torso: no head, cut off straight below the waist, the upper arms down to the elbows; NO forearms, NO hands
- Two forearms in the sleeves with the clawed, scaled hands in fingerless gloves, lying on a table, pointing toward its centre, open at the elbow end
- The ring of keys on its cord, on its own
- A round portrait for a nameplate: the head and shoulders inside a circle, facing the viewer's right
- Four seated reference poses, waist up behind the curved edge of a round green poker table, forearms resting on its edge, hands apart, in the SAME four poses as the Stranger's: level; looking down at the felt; rubbing his clawed hands; leaning back, settled

STYLE, the most important rule: match the attached sheets of the Stranger (the game's default online player) exactly: the same inked GRAPHIC-NOVEL style, halfway between a bright cartoon and a dark painted illustration. Take NOTHING of the Stranger's look: no charcoal coat, no teal scarf, no faceless shadow, unless told. What makes that style, and this drawing must have all of it: a thick, dark, inked outline of even weight round every shape; flat cel shading in three or four HARD-EDGED tones, the shadows deep and covering a good part of each form; a little rough, dry-brush texture inside the shadows only; muted colour, never glossy (gold, diamond and money are drawn as flat bands of colour with a few hard highlights, never shiny 3D). NO airbrush, NO soft gradients, NO smooth 3D rendering, NO glossy highlights. Big clear readable shapes and a silhouette that reads at a tiny size; grown-up proportions, never chibi, never cute. A neutral light that sits in any room: a soft warm key light and a cool rim light, laid in as flat bands of colour. NOT a children's cartoon, NOT toy-like, NOT photoreal, NOT a 3D render.
```

### Pose sheet A

```
Character pose sheet for 2D animation reference: the Miser, exactly as on the attached character sheet (a whole dragon, old and miserly, built like a man from the waist up: a long scaly dragon's head with long swept-back horns, yellow slit-pupilled eyes and a straggly grey chin-beard, dull greyish-green scales with a bronze throat, no wings, in a threadbare brown coat, a frayed grey scarf and fingerless gloves with his claws poking through, a ring of iron keys on a cord round his neck, colours, line weight, graphic-novel style).

Draw 6 poses in a grid, 3 across and 2 down, in this order. Every pose: waist up, seated behind the curved edge of a round green poker table, three-quarter view facing the viewer's right, the same size, in the same place in its cell, with the table edge at the same height in every cell. Leave a little white between him and the cell's edges, the tips of his horns included: nothing of him is cut off. Nothing below the table edge. No chair: nothing at all behind him, just white.

IMPORTANT for every pose: the arm that the pose does not mention stays EXACTLY as in pose 1, same position, same hand. He is a WHOLE dragon in every pose, head and hands: never a human face, never human skin. Wingless: nothing rises behind his shoulders. COPY EACH POSE FROM THE LAST ATTACHED IMAGE, THE STRANGER'S POSE SHEET, EXACTLY: the same body position, the same arm and hand placement, the same head angle, at the same size and in the same place in its cell, with the table edge at the same height. Only the character is changed. Keep EXACTLY the inked graphic-novel style of the attached sheets: thick, even, dark outlines; flat, hard-edged cel shading in three or four tones with deep shadows; a little dry-brush texture in the shadows only; muted colour; a soft warm key light and a cool rim light as flat bands. NO airbrush, NO soft gradients, NO glossy 3D look; NOT a children's cartoon, NOT cute.

1. At rest: both forearms lying along the table's edge, the clawed, scaled hands in fingerless gloves resting on the felt in front, a hand's width apart, relaxed and NOT touching, NOT laced, NOT overlapping; head level
2. Peeking at the cards: the right hand cupped low over the felt in front, thumb lifted a little, as if shielding something small; head tilted down
3. Checking: two fingers of the right hand tapping the felt
4. Calling: the right hand flat, fingertips leading, pushing forward along the felt
5. Betting: leaning in, the right hand pushed well forward along the felt
6. Folding: a small push of the right hand toward the middle of the table, palm down

No cards and no chips anywhere: the hands are empty. Pure white background around each pose; poses do not touch. No text, no numbers, no labels. No wings, no tail, no fire, no human face, no coins or gold drawn, no heap of treasure, no chair, no cards, no chips.
```

### Pose sheet B

```
Character pose sheet for 2D animation reference: the Miser, exactly as on the attached sheets, drawn to match the attached pose sheet: same size, same angle, same place in each cell, same table edge height, same long greyish-green dragon head with swept-back horns, yellow slit eyes and straggly grey chin-beard, bronze throat, no wings, the threadbare brown coat with patched elbows, frayed grey scarf, fingerless gloves with the claws through them, the ring of keys on its cord.

Draw 6 poses, 3 across and 2 down, in this order. Every pose: waist up, behind the curved edge of a round green poker table, three-quarter view facing the viewer's right, no chair, nothing behind him, nothing of him cut off by the cell's edge. Nothing below the table edge. The arm a pose does not mention stays EXACTLY as in the at-rest pose (hands resting apart). He is a WHOLE dragon in every pose, head and hands: never a human face, never human skin. Wingless: nothing rises behind his shoulders. COPY EACH POSE FROM THE LAST ATTACHED IMAGE, THE STRANGER'S POSE SHEET, EXACTLY: the same body position, the same arm and hand placement, the same head angle, at the same size and in the same place in its cell, with the table edge at the same height. Only the character is changed. Keep EXACTLY the inked graphic-novel style of the attached sheets: thick, even, dark outlines; flat, hard-edged cel shading in three or four tones with deep shadows; a little dry-brush texture in the shadows only; muted colour; a soft warm key light and a cool rim light as flat bands. NO airbrush, NO soft gradients, NO glossy 3D look; NOT a children's cartoon, NOT cute.

1. All in: both hands pushing forward along the felt together, leaning in
2. Showing: the right hand turning palm up from the felt, as if turning something over
3. A big win: both clawed hands raised, gloating, the yellow eyes blazing, the crest of spines raised, two puffs of smoke from the nostrils
4. A crushing loss: hunched over, both clawed hands clutching the table edge, head bowed low, teeth bared
5. Down to two players: leaning in on both forearms, head level, the face toward the viewer
6. Talking: the right hand raised a little, palm open

No cards and no chips anywhere: the hands are empty. Pure white background around each pose; poses do not touch. No text, no numbers, no labels. No wings, no tail, no fire, no human face, no coins or gold drawn, no heap of treasure, no chair, no cards, no chips.
```

### Pose sheet C

```
Character pose sheet for 2D animation reference: the Miser, exactly as on the attached sheets, drawn to match the attached pose sheet: same size, same angle, same place in each cell, same table edge height, same long greyish-green dragon head with swept-back horns, yellow slit eyes and straggly grey chin-beard, bronze throat, no wings, the threadbare brown coat with patched elbows, frayed grey scarf, fingerless gloves with the claws through them, the ring of keys on its cord.

Draw 6 poses, 3 across and 2 down, in this order. Every pose: waist up, behind the curved edge of a round green poker table, three-quarter view facing the viewer's right, no chair, nothing behind him, nothing of him cut off by the cell's edge. Nothing below the table edge. The arm a pose does not mention stays EXACTLY as in the at-rest pose (hands resting apart). He is a WHOLE dragon in every pose, head and hands: never a human face, never human skin. Wingless: nothing rises behind his shoulders. COPY EACH POSE FROM THE LAST ATTACHED IMAGE, THE STRANGER'S POSE SHEET, EXACTLY: the same body position, the same arm and hand placement, the same head angle, at the same size and in the same place in its cell, with the table edge at the same height. Only the character is changed. Keep EXACTLY the inked graphic-novel style of the attached sheets: thick, even, dark outlines; flat, hard-edged cel shading in three or four tones with deep shadows; a little dry-brush texture in the shadows only; muted colour; a soft warm key light and a cool rim light as flat bands. NO airbrush, NO soft gradients, NO glossy 3D look; NOT a children's cartoon, NOT cute.

1. Rubbing his clawed hands together in front of him, greedy
2. Counting on the claws of the left hand with a claw of the right, muttering
3. Breathing out a thin curl of smoke from his nostrils, eyes half closed, content; arms as at rest
4. Lifting the ring of keys on its cord at his chest with the right hand, checking them
5. Hunching lower over the table, both forearms drawn in close, guarding
6. Glancing sideways, suspicious: head turned toward the left of the picture, eyes narrowed; arms as at rest

No cards and no chips anywhere: the hands are empty. Pure white background around each pose; poses do not touch. No text, no numbers, no labels. No wings, no tail, no fire, no human face, no coins or gold drawn, no heap of treasure, no chair, no cards, no chips.
```
