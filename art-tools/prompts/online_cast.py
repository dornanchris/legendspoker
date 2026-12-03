"""The online cast's prompts: the five Fortune skins, the three Steam characters
and the Diver (the beta testers' figure).

    python3 art-tools/prompts/online_cast.py

Writes each character's <id>_parts/poses_spec.json and POSES.md (through
poses.py, like every other character) and all nine together in
ONLINE-CHARACTER-PROMPTS.md at the repo root, to work through in one go.

Every one of them is drawn OVER THE STRANGER'S OWN POSES (the collections
spec: "reuse the Hero rig where practical"): the same 18 poses, the same
size and place in each cell, so the Stranger's rig (avatar_parts/pose_rig.json)
fits each with little more than new images. Online avatars have NO tells
(rule 3): sheet A is the poker actions, B the public beats, C a cosmetic
loop played at random.
"""
import json, os, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
ART = os.path.join(ROOT, 'art-tools')
SRC = 'art-tools/avatar_parts/sources'

STYLE = ("STYLE, the most important rule: match the attached sheets of the Stranger (the game's default online player) exactly: the same inked "
         "GRAPHIC-NOVEL style, halfway between a bright cartoon and a dark painted illustration. Take NOTHING of the Stranger's look: no charcoal coat, "
         "no teal scarf, no faceless shadow, unless told. What makes that style, and this drawing must have all of it: a thick, dark, inked outline of "
         "even weight round every shape; flat cel shading in three or four HARD-EDGED tones, the shadows deep and covering a good part of each form; a "
         "little rough, dry-brush texture inside the shadows only; muted colour, never glossy (gold, diamond and money are drawn as flat bands of "
         "colour with a few hard highlights, never shiny 3D). NO airbrush, NO soft gradients, NO smooth 3D rendering, NO glossy highlights. Big clear "
         "readable shapes and a silhouette that reads at a tiny size; grown-up proportions, never chibi, never cute. A neutral light that sits in any "
         "room: a soft warm key light and a cool rim light, laid in as flat bands of colour. NOT a children's cartoon, NOT toy-like, NOT photoreal, "
         "NOT a 3D render.")
SHORT = ("Keep EXACTLY the inked graphic-novel style of the attached sheets: thick, even, dark outlines; flat, hard-edged cel shading in three or "
         "four tones with deep shadows; a little dry-brush texture in the shadows only; muted colour; a soft warm key light and a cool rim light as "
         "flat bands. NO airbrush, NO soft gradients, NO glossy 3D look; NOT a children's cartoon, NOT cute.")
COPY = (" COPY EACH POSE FROM THE LAST ATTACHED IMAGE, THE STRANGER'S POSE SHEET, EXACTLY: the same body position, the same arm "
        "and hand placement, the same head angle, at the same size and in the same place in its cell, with the table edge at the same height. Only "
        "the character is changed.")
RULE3 = ("**Rule 3 governs everything it does:** an online avatar's movements have ZERO correlation with the player's cards, so it has NO tells. "
         "Sheet A is the poker actions and sheet B the public beats (what everyone at the table already saw); sheet C is a COSMETIC loop played at "
         "random. Its hands are empty in every pose: the game moves the cards and chips.")

# Each: id, title, name, pronoun, the outer edge of the drawing, the look in a
# line (recap), the look in full (desc), what never changes (same), what to
# leave out (no), hands, the big win and crushing loss, the heads-up face,
# the six cosmetic loops, and the pieces of its character sheet.
CAST = [
  dict(id='money_bags', title='Money Bags (Fortune, 250,000 chips)', name='Money Bags', him='him', collection='Fortune',
       why='The first Fortune skin: the Stranger\'s own silhouette (the collections spec: "hero silhouette; money-green accents and dollar motifs"), so a player who buys it still reads as a player.',
       extremity='the crown and brim of his hat',
       recap='the Stranger\'s silhouette made rich: a wide-brimmed money-green hat with a gold band and a small gold dollar-sign buckle, a long dark money-green coat with the collar turned up, its lining a pattern of plain green banknotes, a gold scarf, dark green gloves, and under the hat brim no face at all, only a smooth soft shadow with two small gold glints for eyes',
       desc='Money Bags: the Stranger\'s exact silhouette, made rich. A wide-brimmed money-green hat with a gold band and a small gold dollar-sign buckle; a long dark money-green coat with the collar turned up high, its lining (seen at the collar and cuffs) a pattern of plain green banknotes; a gold scarf wrapped at the throat; dark green gloves; a fat drawstring money bag with a dollar sign tucked at the belt. Under the hat brim there is NO face, only a smooth, soft, dark shadow with two small gold glints where the eyes would be. Nothing about the figure says man or woman: no tie, no visible hair. The banknotes are invented: no real portraits, no real bill designs, no numbers.',
       same='money-green wide-brimmed hat with the gold dollar buckle, money-green coat with the banknote lining, gold scarf, dark green gloves, the shadow face with two gold glints',
       keep=' Under the hat brim there is NO face in any pose: only a smooth, soft, dark shadow with two small gold glints for eyes.',
       no='No real banknotes or portraits, no numbers, no chair, no cards, no chips.',
       hands='dark green gloved hands', face='the hat brim',
       win='A big win: both gloved fists raised above the shoulders, the hat tipped back, the gold glints bright',
       loss='A crushing loss: the right hand pulling the hat brim down low over the shadow, head bowed, the left hand flat on the felt',
       loops=[('Tips the hat by its gold buckle', 'Tipping the brim of the hat with two fingers of the right hand at the gold buckle, a friendly greeting'),
              ('Pats the money bag at the belt', 'Patting the money bag tucked at the belt with the right hand, pleased'),
              ('Straightens the gold scarf', 'Settling the gold scarf at the collar with the right hand'),
              ('Leans back, settling in', 'Leaning back a little, settling into the seat, hands sliding back to the table\'s edge'),
              ('Turns back a cuff to show the banknote lining', 'Turning back the left coat cuff with the right hand, showing the banknote lining'),
              ('Glances round the room', 'Glancing round the room: head turned away toward the left of the picture; arms as at rest')],
       prop='The hat on its own, and the money bag on its own',
       greet='tipping the hat at its gold buckle'),
  dict(id='mr_money', title='Mr. Money (Fortune, 500,000 chips)', name='Mr. Money', him='him', collection='Fortune',
       why='The collections spec: "suit constructed from dollar bills".',
       extremity='the crown of his hat',
       recap='a dapper, cheerful man of middle years with slicked dark hair, a neat moustache and a gold monocle, in a three-piece suit and bowler hat tailored entirely from stitched, folded green banknotes, a bow tie folded from one bill',
       desc='Mr. Money: a dapper, cheerful man of middle years, slicked dark hair, a neat moustache, a gold monocle on a chain, a confident half smile. His three-piece suit, waistcoat and bowler hat are tailored entirely from green banknotes, stitched together at visible seams, the notes folded crisp at the lapels; his bow tie is folded from a single bill; a gold watch chain across the waistcoat. The banknotes are invented: no real portraits, no real bill designs, no numbers, only a plain oval and a simple border on each note.',
       same='slicked dark hair, moustache and gold monocle, the bowler hat and three-piece suit of stitched banknotes, the bill-folded bow tie, the gold watch chain',
       keep='', no='No real banknotes or portraits, no numbers, no cigar, no chair, no cards, no chips.',
       hands='bare hands', face='the face',
       win='A big win: both fists raised above the shoulders, beaming, the monocle popping out on its chain',
       loss='A crushing loss: the right hand over the eyes, head bowed, the monocle hanging on its chain, the left hand flat on the felt',
       loops=[('Polishes the monocle', 'Taking the monocle out with the right hand and polishing it on the banknote lapel'),
              ('Smooths the moustache', 'Smoothing one side of the moustache with a fingertip of the right hand'),
              ('Straightens the bill bow tie', 'Straightening the banknote bow tie with both hands'),
              ('Checks the gold pocket watch', 'Drawing the gold watch from the waistcoat on its chain and glancing at it, right hand'),
              ('Tugs a banknote cuff straight', 'Tugging the left banknote cuff straight with the right hand'),
              ('Glances round the room', 'Glancing round the room: head turned away toward the left of the picture; arms as at rest')],
       prop='The bowler hat on its own, and the monocle on its chain on its own',
       greet='touching the bowler\'s brim'),
  dict(id='dr_diamonds', title='Dr. Diamonds (Fortune, 1,000,000 chips)', name='Dr. Diamonds', him='him', collection='Fortune',
       why='The collections spec: "faceted diamond humanoid". His facets are hard flat planes of colour, the crystal overlay the spec asks to test.',
       extremity='the top of his head',
       recap='a humanoid cut from pale blue-white diamond, his head a brilliant-cut gem with flat facets and two bright glints for eyes, no mouth, in a black tailcoat, white waistcoat and white bow tie, his hands faceted crystal',
       desc='Dr. Diamonds: a humanoid cut entirely from diamond. His head is a brilliant-cut gem, the table facet on top, drawn as hard flat planes of pale blue, white and lilac, the facets edged in the dark outline; two bright white glints for eyes, no nose, no mouth. His hands and the facets showing at his collar are the same faceted crystal. He wears a sharp black tailcoat, a white waistcoat and a white bow tie, a small diamond stud in the lapel; cool, precise, a surgeon\'s poise. The facets are flat colour and hard edges, NEVER glossy, never sparkling 3D.',
       same='brilliant-cut diamond head with flat facets and two glints for eyes, faceted crystal hands, black tailcoat, white waistcoat and white bow tie',
       keep=' His head stays the same faceted gem in every pose (no mouth); it only turns and tilts.',
       no='No mouth, no hair, no hat, no sparkles or lens flares, no chair, no cards, no chips.',
       hands='faceted crystal hands', face='the faceted head',
       win='A big win: both crystal fists raised above the shoulders, every facet catching a hard bright highlight',
       loss='A crushing loss: head bowed, the facets dulled to grey, the right hand flat across the top of the gem, the left hand flat on the felt',
       loops=[('Turns his head, the facets catching the light', 'Turning his head a little toward the viewer, a hard highlight running across the facets; arms as at rest'),
              ('Taps the lapel stud', 'Tapping the diamond stud in his lapel with one crystal finger of the right hand'),
              ('Straightens the white bow tie', 'Straightening the white bow tie with both hands'),
              ('Flexes the crystal fingers', 'Flexing the fingers of the right hand, held up a little above the felt, examining them'),
              ('Tugs the tailcoat cuff', 'Tugging the left tailcoat cuff straight with the right hand'),
              ('Leans back, settling in', 'Leaning back a little, settling into the seat, hands sliding back to the table\'s edge')],
       prop='His right hand on its own, open, to show the facets',
       greet='touching the lapel stud'),
  dict(id='gold_gentleman', title='The Gold Gentleman (Fortune, 2,500,000 chips)', name='the Gold Gentleman', him='him', collection='Fortune',
       why='The collections spec: "extravagant all-gold suit".',
       extremity='the crown of his top hat',
       recap='a tall, grand older gentleman with a white handlebar moustache and gold-rimmed pince-nez, in an extravagant all-gold suit: gold top hat, gold tailcoat with wide lapels, gold brocade waistcoat, gold cravat with a big ruby pin, gold gloves',
       desc='The Gold Gentleman: a tall, grand older gentleman, pleased with himself, a white handlebar moustache and white side whiskers, gold-rimmed pince-nez. Everything he wears is gold: a tall gold top hat, a gold tailcoat with wide lapels, a gold brocade waistcoat (the brocade a few big flat shapes, not fine detail), a gold cravat held by one big ruby pin, gold gloves. The golds are flat bands of deep ochre, gold and pale yellow with hard highlights, NEVER shiny metal 3D. The one other colour is the ruby.',
       same='white handlebar moustache and pince-nez, the gold top hat, gold tailcoat, gold brocade waistcoat, gold cravat with the ruby pin, gold gloves',
       keep='', no='No cane, no jewellery but the ruby pin, no chair, no cards, no chips.',
       hands='gold gloved hands', face='the face',
       win='A big win: both gold fists raised above the shoulders, laughing, the top hat tipped back',
       loss='A crushing loss: the right hand pulling the top hat forward over the eyes, head bowed, the left hand flat on the felt',
       loops=[('Twirls the moustache', 'Twirling one end of the handlebar moustache between finger and thumb of the right hand'),
              ('Adjusts the pince-nez', 'Settling the pince-nez on his nose with the right hand'),
              ('Straightens the ruby pin', 'Straightening the ruby pin in the cravat with the right hand'),
              ('Brushes a speck off the gold lapel', 'Brushing a speck off the left gold lapel with the back of the right hand'),
              ('Tips the gold top hat', 'Tipping the gold top hat with the right hand, a grand greeting'),
              ('Leans back, settling in', 'Leaning back a little, settling into the seat, hands sliding back to the table\'s edge')],
       prop='The gold top hat on its own',
       greet='tipping the gold top hat'),
  dict(id='the_miser', title='The Miser (Fortune, 5,000,000 chips)', name='the Miser', him='him', collection='Fortune',
       why='The collections spec: "wealth hoarder developing dragon scales". The owner\'s call (1 December 2026): the WHOLE dragon, not a man half turned. Fafnir of the Eddas, who became a dragon to lie on his hoard: a wingless wyrm of the old Norse kind, sitting at the table like any player, in a miser\'s threadbare coat; nothing of any modern dragon (no winged red-gold dragon on a heap of gold).',
       extremity='the tips of his horns',
       recap='a whole dragon, old and miserly, built like a man from the waist up: a long scaly dragon\'s head with long swept-back horns, yellow slit-pupilled eyes and a straggly grey chin-beard, dull greyish-green scales with a bronze throat, no wings, in a threadbare brown coat, a frayed grey scarf and fingerless gloves with his claws poking through, a ring of iron keys on a cord round his neck',
       desc='The Miser: a WHOLE dragon, old and miserly, built like a man from the waist up and sitting at the table like any player: Fafnir, who became a dragon to guard his hoard. A long dragon\'s head on a short scaly neck: a long snout with flared nostrils, a thin, tight-lipped mouth with a few teeth showing at the corner, heavy brows, yellow eyes with slit pupils, two long horns swept back from the brow, a low crest of short spines down the back of the neck, and a thin, straggly grey beard of whiskers at the chin, like an old man\'s. Dull greyish-green scales, a bronze-gold throat and chest. Thin and a little stooped, bony shoulders. Wingless, like the old Norse dragons, and no tail is seen. He wears a threadbare dark brown coat with patched elbows, a frayed grey scarf, fingerless woollen gloves with his long dark claws poking through; a ring of old iron keys hangs on a cord round his neck. Scales are drawn as big flat overlapping shapes in two or three tones, never fine texture. Greedy and sly, never horrifying, never cute. NOT a man with scales: no human face, no human skin anywhere.',
       same='long greyish-green dragon head with swept-back horns, yellow slit eyes and straggly grey chin-beard, bronze throat, no wings, the threadbare brown coat with patched elbows, frayed grey scarf, fingerless gloves with the claws through them, the ring of keys on its cord',
       keep=' He is a WHOLE dragon in every pose, head and hands: never a human face, never human skin. Wingless: nothing rises behind his shoulders.',
       no='No wings, no tail, no fire, no human face, no coins or gold drawn, no heap of treasure, no chair, no cards, no chips.',
       hands='clawed, scaled hands in fingerless gloves', face='the face',
       win='A big win: both clawed hands raised, gloating, the yellow eyes blazing, the crest of spines raised, two puffs of smoke from the nostrils',
       loss='A crushing loss: hunched over, both clawed hands clutching the table edge, head bowed low, teeth bared',
       loops=[('Rubs his hands together', 'Rubbing his clawed hands together in front of him, greedy'),
              ('Counts on his claws', 'Counting on the claws of the left hand with a claw of the right, muttering'),
              ('Breathes out a curl of smoke', 'Breathing out a thin curl of smoke from his nostrils, eyes half closed, content; arms as at rest'),
              ('Checks the ring of keys', 'Lifting the ring of keys on its cord at his chest with the right hand, checking them'),
              ('Hunches lower, guarding the table', 'Hunching lower over the table, both forearms drawn in close, guarding'),
              ('Glances side to side, suspicious', 'Glancing sideways, suspicious: head turned toward the left of the picture, eyes narrowed; arms as at rest')],
       prop='The ring of keys on its cord, on its own',
       greet='rubbing his clawed hands'),
  dict(id='card_shark', title='The Card Shark (Steam edition)', name='the Card Shark', him='him', collection='Steam',
       why='The collections spec: "anthropomorphic shark gambler", owned with the Steam game. A gambler first; nothing of any film shark.',
       extremity='the top of his eyeshade and dorsal fin',
       recap='a grinning grey-blue shark gambler, a shark\'s head with a broad toothy grin and small black eyes, his dorsal fin through the back of his collar, in a green card-dealer\'s eyeshade, a white shirt with garters on the sleeves, a striped waistcoat and a loose red tie, grey hands',
       desc='The Card Shark: an anthropomorphic shark, a cardsharp of the old riverboats. A grey-blue shark\'s head with a pale belly-white jaw, small round black eyes, a broad grin full of neat triangular teeth; his dorsal fin rises through the back of his collar. He wears a green card-dealer\'s eyeshade, a white shirt with red garters on the sleeves, a striped mustard-and-brown waistcoat, a loose red tie; grey hands with five fingers. Sly and charming, never frightening.',
       same='grey-blue shark head with the toothy grin and small black eyes, the dorsal fin through the collar, the green eyeshade, white shirt with red sleeve garters, striped waistcoat, loose red tie',
       keep='', no='No blood, no gore, no cigar, no chair, no cards, no chips.',
       hands='grey hands', face='the eyeshade',
       win='A big win: both fists raised above the shoulders, the jaw wide open in a huge grin, the eyeshade pushed back',
       loss='A crushing loss: the right hand pulling the eyeshade down over the eyes, the grin gone flat, head bowed, the left hand flat on the felt',
       loops=[('Tilts the green eyeshade', 'Tilting the green eyeshade up a little with two fingers of the right hand'),
              ('Snaps a sleeve garter', 'Snapping the left sleeve garter with the right hand'),
              ('Loosens the red tie', 'Loosening the red tie with a finger of the right hand'),
              ('Grins wide, showing every tooth', 'Grinning wide toward the viewer, every tooth showing; arms as at rest'),
              ('Rolls his shoulders', 'Rolling his shoulders back, the dorsal fin rising; hands at the table\'s edge'),
              ('Glances round the room', 'Glancing round the room: head turned away toward the left of the picture; arms as at rest')],
       prop='The eyeshade on its own',
       greet='tilting the eyeshade'),
  dict(id='leprechaun', title='The Leprechaun (Steam edition)', name='the Leprechaun', him='him', collection='Steam',
       why='The collections spec: "traditional lucky Irish folklore figure", owned with the Steam game. The leprechaun of the old tales, the fairy shoemaker, small and shrewd; nothing of any cereal mascot or film.',
       extremity='the top of his cocked hat',
       recap='a small, wiry, shrewd old leprechaun with a white beard and rosy cheeks, in a three-cornered cocked hat, a bottle-green frock coat with big brass buttons, a red waistcoat and a shoemaker\'s leather apron',
       desc='The Leprechaun: the fairy shoemaker of the old Irish tales. A small, wiry old man with a sharp nose, rosy cheeks, bright knowing eyes and a short white beard; a three-cornered cocked hat; a bottle-green frock coat with big brass buttons; a red waistcoat; a shoemaker\'s worn leather apron over it all; a sprig of shamrock in the hat. He is small, so he sits a little lower at the table than the others, shrewd and merry, never cute, never a mascot.',
       same='short white beard and rosy cheeks, the three-cornered cocked hat with the shamrock, the bottle-green frock coat with brass buttons, the red waistcoat and the leather apron',
       keep=' He is small: in every pose he sits a little lower behind the table edge than the Stranger did, his shoulders lower in the cell.',
       no='No rainbow, no pot of gold, no pipe, no coins, no chair, no cards, no chips.',
       hands='bare hands', face='the face',
       win='A big win: both fists raised, kicking up in delight, the cocked hat jumping off his head',
       loss='A crushing loss: the cocked hat pulled down hard over the eyes with both hands, beard bristling, head bowed',
       loops=[('Tips the cocked hat', 'Tipping the cocked hat with the right hand, a merry greeting'),
              ('Strokes the white beard', 'Stroking the short white beard with the right hand, shrewd'),
              ('Polishes a brass button', 'Polishing a brass button of the coat with the cuff of the right sleeve'),
              ('Taps the side of his nose', 'Tapping the side of his nose with a finger of the right hand, knowing'),
              ('Brushes off the leather apron', 'Brushing off the leather apron with the right hand'),
              ('Glances round the room', 'Glancing round the room: head turned away toward the left of the picture; arms as at rest')],
       prop='The cocked hat on its own',
       greet='tipping the cocked hat'),
  dict(id='phantom', title='The Phantom of the Opera (Steam launch bonus)', name='the Phantom', him='him', collection='Steam',
       why='The collections spec: "gothic masked figure; original literary inspiration", for an early Steam purchase. Leroux\'s Erik (1910), who hides his WHOLE face: NOT the musical\'s half mask, NOT a red rose with a black ribbon (both belong to the stage show, which is in copyright). The mask is ivory, the owner\'s pick from the first character sheet (30 November 2026), and it must stay FULL-face, both sides, forehead to chin: that is what keeps it Leroux\'s.',
       extremity='the crown of his hat',
       recap='a tall, lean gentleman of the Paris Opera, in a smooth ivory mask covering his WHOLE face, long dark wavy hair, a black hat with a wide flat brim and a low flat crown, a black opera cloak lined in deep red and chained across the chest in gold, a black frock coat, a pale gold waistcoat, a white cravat, white gloves',
       desc='The Phantom: Leroux\'s Erik, the ghost of the Paris Opera. Tall, lean and elegant. A smooth IVORY mask, the colour of old bone, covers his WHOLE face, both sides, forehead to chin: flat, sharp planes, a long straight nose, no mouth, two almond eye holes in which his eyes glint amber-gold; long dark brown wavy hair falling to his collar; a black hat with a wide flat brim and a low, flat-topped crown; a black opera cloak lined in deep red, with a high standing collar, fastened across the chest by a gold chain between two round gold clasps; a black frock coat; a pale gold brocade waistcoat; a white cravat tied in a loose bow at the throat; white gloves, small gold cufflinks at the black cuffs. Courtly and theatrical, gothic but never a horror monster. NOT a half mask, NOT a rose.',
       same='ivory full-face mask with amber eyes, long dark wavy hair, black flat-crowned wide-brimmed hat, black opera cloak lined in red with its gold chain and clasps, black frock coat, pale gold waistcoat, white cravat, white gloves',
       keep=' The ivory mask covers his WHOLE face in every pose, both sides, forehead to chin: never a half mask, never black.',
       no='No half mask, no black mask, no rose, no chandelier, no chair, no cards, no chips.',
       hands='white gloved hands', face='the mask',
       win='A big win: both arms flung up and out in a grand theatrical flourish, the cloak flaring behind',
       loss='A crushing loss: the red-lined cloak drawn up across the lower half of the mask with the right hand, head turned away and bowed, the left hand flat on the felt',
       loops=[('Sweeps the cloak back over a shoulder', 'Sweeping the red-lined cloak back over the right shoulder with the right hand'),
              ('Touches the edge of the mask', 'Touching the edge of the mask at the cheek with two gloved fingers of the right hand'),
              ('Conducts a phrase of music', 'Conducting a phrase of music with one gloved finger of the right hand, raised a little above the felt, head tilted, listening'),
              ('Straightens the cravat', 'Straightening the white cravat at his throat with the gloved fingers of the right hand'),
              ('Bows his head, courtly', 'A small courtly bow of the head, the hat brim dipping; arms as at rest'),
              ('Glances up toward the boxes', 'Glancing up and to the left of the picture, as if toward the opera boxes; arms as at rest')],
       prop='The hat on its own, and the mask on its own',
       greet='a courtly touch of the hat brim'),
  dict(id='diver', title='The Diver (the beta testers\' figure)', name='the Diver', him='him', collection='given to the beta testers, never sold',
       why='The beta testers\' figure (the owner, 3 December 2026): granted on the server to every account that plays online while testing is on, kept after launch, never sold. "Went down first." The first men down in brass: the standard diving dress of the 1840s, the Deane brothers\' helmet sealed to a suit (the Deanes found the Mary Rose in 1836; Victorian divers such as Alexander Lambert went down for sunken gold). He is nobody in particular: no face shows behind the glass, so he is a mystery and a likeness of no one. Historical dress, public domain; no maker\'s plate, no lettering.',
       extremity='the top of his helmet',
       recap='a Victorian deep-sea diver in a big round copper helmet with brass fittings, a round front window framed in brass and a small grilled window at each side, bolted to a copper breastplate; behind the glass NO face, only dark blue-green glass with a curved highlight and two small pale glints for eyes; a patched tan canvas diving suit with dark rubber cuffs, weathered bare hands, a loop of grey air hose over the left shoulder',
       desc='The Diver: a Victorian deep-sea diver in the standard diving dress of the 1840s, the first men to go down in brass. A big round COPPER helmet, its dome warm reddish copper, its fittings brass: a round front window framed in a thick brass ring, and a smaller round window on each side behind a brass grille of three bars; a short hose fitting at the back of the helmet and a small brass valve on its side. The helmet sits on a copper breastplate that covers the shoulders and upper chest, fastened to the suit\'s collar by a ring of brass wing nuts. Behind the front window there is NO face: deep blue-green glass with one curved white highlight across it, and behind it only two small pale glints where the eyes would be. A heavy diving suit of tan rubberised canvas, creased and patched, with thick dark rubber cuffs at the wrists; weathered bare hands. A length of grey air hose loops over his left shoulder and down behind his back. Broad-shouldered, steady and calm. Copper and brass are flat bands of colour with a few hard highlights, NEVER shiny 3D metal. A mystery, never menacing: NOT a robot, NOT a monster.',
       same='big round copper helmet with brass fittings, the round front window and the grilled side windows, the copper breastplate and its ring of wing nuts, the dark glass with two pale glints and NO face, the patched tan canvas suit with dark rubber cuffs, the loop of grey air hose over the left shoulder',
       keep=' Behind the front window there is NO face in any pose: only the dark blue-green glass, its highlight and two small pale glints for eyes. The helmet turns and tilts a little with his head (a cartoon\'s licence: a real one was bolted down).',
       no='No face behind the glass, no maker\'s plate or lettering, no knife, no fish, no water, no chair, no cards, no chips.',
       hands='weathered bare hands with dark rubber cuffs at the wrists', face='the front window',
       win='A big win: both fists raised above the shoulders, a burst of round bubbles rising from the valve on the side of the helmet, the two eye glints bright',
       loss='A crushing loss: head bowed, the right palm flat against the front window, the glass fogged grey, the left hand flat on the felt',
       loops=[('Wipes the fogged front window', 'Wiping the front window with the side of the right hand, the glass fogged white round its edges'),
              ('Taps the valve, a few bubbles rise', 'Tapping the brass valve on the side of the helmet with two fingers of the right hand, three small round bubbles rising from it'),
              ('Knocks on the helmet to clear an ear', 'Knocking twice on the side of the helmet with a knuckle of the right hand, the helmet tilted, as if clearing water from an ear'),
              ('Gives a wing nut a turn', 'Giving a brass wing nut at the collar a turn with the right hand, checking the seal'),
              ('Settles the air hose on his shoulder', 'Settling the loop of grey air hose on the left shoulder with the right hand'),
              ('Glances round the room', 'Glancing round the room: helmet turned away toward the left of the picture; arms as at rest')],
       prop='The front window\'s glass on its own, dark with its highlight and the two glints; the same glass fogged white; and the helmet on its own',
       greet='touching two fingers to the brass rim of the front window, a diver\'s salute'),
]


def spec(c: dict) -> dict:
    a = [
        f"At rest: both forearms lying along the table's edge, the {c['hands']} resting on the felt in front, a hand's width apart, relaxed and NOT touching, NOT laced, NOT overlapping; head level",
        "Peeking at the cards: the right hand cupped low over the felt in front, thumb lifted a little, as if shielding something small; head tilted down",
        "Checking: two fingers of the right hand tapping the felt",
        "Calling: the right hand flat, fingertips leading, pushing forward along the felt",
        "Betting: leaning in, the right hand pushed well forward along the felt",
        "Folding: a small push of the right hand toward the middle of the table, palm down",
    ]
    b = [
        "All in: both hands pushing forward along the felt together, leaning in",
        "Showing: the right hand turning palm up from the felt, as if turning something over",
        c['win'], c['loss'],
        f"Down to two players: leaning in on both forearms, head level, {c['face']} toward the viewer",
        "Talking: the right hand raised a little, palm open",
    ]
    table = [['A1', 'Rest: forearms on the table\'s edge, hands apart', 'IDLE'], ['A2', 'Peeking at the cards (right hand)', 'MECH'],
             ['A3', 'Check: two fingers tap the felt', 'MECH'], ['A4', 'Call: right hand pushes forward along the felt', 'MECH'],
             ['A5', 'Bet: leans in, right hand pushed well forward', 'MECH'], ['A6', 'Fold: a small push of the hand', 'MECH'],
             ['B1', 'All in: both hands push forward together', 'MECH'], ['B2', 'Show: right hand turns palm up', 'MECH'],
             ['B3', 'Big win (`win_big`)', 'BEAT'], ['B4', 'Crushing loss (`lose_big`)', 'BEAT'],
             ['B5', 'Heads up: leaning in on both forearms', 'BEAT'], ['B6', 'Talking: a hand raised, palm open', 'BEAT']]
    table += [[f'C{n + 1}', label, 'LOOP'] for n, (label, _) in enumerate(c['loops'])]
    character = (
        f"Character sheet for 2D animation rigging: {c['name']}, a player at an online poker table. Copy the LAYOUT of the FIRST attached sheet (the "
        f"Stranger's character sheet: what goes where, and the size of every piece) and its STYLE: take NOTHING of the Stranger's look.\n\n{c['desc']}\n\n"
        "Pure white background (#FFFFFF). Every piece separate, with a closed dark outline and a wide gap all round it; nothing touches or overlaps. "
        "No text, no labels, no frames, no cast shadows.\n\n"
        "The angle: a gentle three-quarter view, turned about 25 degrees from front-on, facing the viewer's right, EXACTLY the Stranger's angle. "
        "Both shoulders clearly visible. NOT profile.\n\n"
        "Draw, all facing the viewer's right, at the same size as the Stranger's pieces:\n"
        f"- Finished heads, with the collar: level; tilted down toward the table; tilted up; turned toward the viewer\n"
        f"- The torso: no head, cut off straight below the waist, the upper arms down to the elbows; NO forearms, NO hands\n"
        f"- Two forearms in the sleeves with the {c['hands']}, lying on a table, pointing toward its centre, open at the elbow end\n"
        f"- {c['prop']}\n"
        "- A round portrait for a nameplate: the head and shoulders inside a circle, facing the viewer's right\n"
        "- Four seated reference poses, waist up behind the curved edge of a round green poker table, forearms resting on its edge, hands apart, "
        f"in the SAME four poses as the Stranger's: level; looking down at the felt; {c['greet']}; leaning back, settled")
    howto = (
        "One fresh ChatGPT chat for all four prompts. The character sheet prompt attaches TWO images, in this order: the Stranger's character sheet "
        f"(`{SRC}/stranger_sheet.png`) and its pose sheet A (`{SRC}/poses_a.png`). Each pose sheet prompt attaches THIS character's own character "
        f"sheet, its own pose sheet A once it exists (for B and C), and LAST the Stranger's pose sheet WITH THE SAME LETTER (`{SRC}/poses_a.png`, "
        "`poses_b.png`, `poses_c.png`), so every pose lands where the Stranger's did and its rig fits. Save the four results in "
        f"`art-tools/{c['id']}_parts/sources/` as `{c['id']}_sheet.png`, `poses_a.png`, `poses_b.png`, `poses_c.png`.")
    return {
        'style_lock': True, 'style': STYLE, 'style_short': SHORT, 'style_ref': None, 'style_sheet': 'the attached sheets',
        'empty_hands': True, 'title': c['title'], 'name': c['name'], 'him': c['him'], 'extremity': c['extremity'], 'same': c['same'],
        'recap': c['recap'], 'keep': c['keep'] + COPY, 'no': c['no'],
        'intro': f"{c['why']} An ONLINE avatar ({c['collection']}), never at the campaign's tables: three-quarter, facing the viewer's right, mirrored as the seat needs, drawn over the Stranger's poses so its rig is reused.\n\n{RULE3}",
        'table': table, 'howto': howto, 'character': character,
        'sheets': {'A': a, 'B': b, 'C': [p for _, p in c['loops']]},
        'face': None,
        'replace': [['colours, line weight, style)', 'colours, line weight, graphic-novel style)']],
    }


def main() -> None:
    parts = []
    for c in CAST:
        d = os.path.join(ART, f"{c['id']}_parts")
        os.makedirs(os.path.join(d, 'sources'), exist_ok=True)
        sp = os.path.join(d, 'poses_spec.json')
        with open(sp, 'w') as f:
            json.dump(spec(c), f, indent=1, ensure_ascii=False)
        out = os.path.join(d, 'POSES.md')
        subprocess.run([sys.executable, os.path.join(ART, 'prompts', 'poses.py'), sp, out], check=True)
        parts.append(open(out).read().replace('\n# ', '\n## ').replace('\n## Prompts', '\n### Prompts').replace('\n### ', '\n#### ').replace('# ', '## ', 1))
    head = (
        "# The online cast: every prompt in one place\n\n"
        "GENERATED by `python3 art-tools/prompts/online_cast.py` (edit it there; each character's own copy is in `art-tools/<id>_parts/POSES.md`).\n\n"
        "Nine characters for ONLINE play only: the five **Fortune** skins bought with chips (Money Bags 250K, Mr. Money 500K, Dr. Diamonds 1M, "
        "the Gold Gentleman 2.5M, the Miser 5M), the three **Steam** characters (the Card Shark and the Leprechaun with the Steam game, the "
        "Phantom as its launch bonus), and **the Diver**, given to the beta testers and never sold. Four images each, 36 in all.\n\n"
        "**How to work through them**\n\n"
        "1. Each character in its own fresh ChatGPT chat, the four prompts in order: the character sheet, then pose sheets A, B and C.\n"
        "2. **Every one is drawn over the Stranger's own poses** (the collections spec: \"reuse the Hero rig\"), so attach the Stranger's sheets as "
        "each character's \"How to\" says. A pose that lands somewhere else costs a hand-set placement later; a redraw is cheaper.\n"
        "3. Save each result in `art-tools/<id>_parts/sources/` under the name its section gives. The folders are made.\n"
        "4. Check before moving on: the hands empty, nothing cut off at a cell's edge, the table edge level across a sheet, no text on the image.\n\n"
        "**Rights (rule 5):** all nine are original or public domain. The Phantom is Leroux's (1910) in a FULL-face ivory mask: never the musical's "
        "half mask or its rose. The Leprechaun is the old tales' shoemaker, nothing of any cereal mascot or film. The Card Shark is a "
        "gambler, nothing of any film shark. The Miser is the Eddas' Fafnir, a wingless Norse wyrm, nothing of any modern dragon. The Diver is the 1840s diving "
        "dress, nobody's likeness (no face shows) and no maker's plate. The banknotes are invented: no real bills, portraits or numbers.\n\n"
        "**Rule 3:** none of them has a tell. Sheet C in each is a cosmetic loop, played at random.\n")
    with open(os.path.join(ROOT, 'ONLINE-CHARACTER-PROMPTS.md'), 'w') as f:
        f.write(head + '\n' + '\n\n---\n\n'.join(parts))


if __name__ == '__main__':
    main()
