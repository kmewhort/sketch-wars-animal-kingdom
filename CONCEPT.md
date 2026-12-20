# Sketch Wars — Animal Kingdom

Draw a creature, watch your own lines spring to life, and send it across a battlefield to breach the other player’s territory. While it fights, you’re already sketching the next one.

An enemy lion is closing in. Do you spend three seconds sketching a rough elephant to stop it, take twelve seconds to give the elephant enough staying power for a second fight, or send a rabbit racing down the open flank? The central decision is **what to draw, where to send it, and when it’s good enough to let go.**

Animal Kingdom is the first Sketch Wars setting.

## Battle

The flagship mode is a continuous, real-time contest. A shared screen has a drawing pad at each end and an oblique 2D battlefield between them. Both players draw at their own pace. Several fights can unfold at once.

Start playtesting with three lives per side, three active animals per player and room for one more sketch in progress. Aim for matches of three to five minutes. These numbers are tuning targets.

1. **Sketch.** A brief pause previews the animal’s name, recognition and detail meters, projected health and strength, and any habitat bonus. Keep drawing to refine it. If the guess is wrong, refine the drawing, undo or redraw. Players cannot select a species or override the prediction. A pause never launches the animal.
2. **Deploy.** Tap Deploy to send the creature straight ahead, or drag it to an entry point along the edge of the field. The drawing peels off the pad and the pad clears. With three creatures already out, keep refining the next one until a slot opens.
3. **Advance.** Three loosely defined lanes guide movement and targeting. Animals meet approaching enemies, stop to fight and can move sideways to help nearby allies. Keep the paths visually open. A player who sends a runner down an empty flank should be able to predict whether it will stay there.
4. **Fight.** Combat runs automatically while players draw. Survivors keep their remaining health and resume advancing or join another fight. Reinforcements can turn a losing encounter around.
5. **Breach.** Reaching the opposing edge costs the defender one life and retires the attacker. Everyone else keeps moving. The first player to lose all three lives loses the match.

The front line emerges from where animals meet. A player can be defending at the top of the screen while breaking through at the bottom.

## A broad ecosystem of counters

Aim for dozens of playable species, with room to grow into hundreds. Every common threat should have several viable answers, including at least one that’s easy to sketch under pressure. Small animals should remain useful throughout the game.

Build matchups from four ingredients.

- **Base stats** set health, strength, movement speed and attack speed.
- **Traits** create broad interactions. Spikes punish contact attacks, armour absorbs blows, and flight avoids some ground attacks.
- **Specific relationships** give memorable pairs distinctive moves, such as a mongoose dodging a snake’s strike.
- **Habitat affinity** gives native animals a modest, visible advantage for the match. Show the affected stat on the pad and briefly announce the boost at deployment.

One possible counter loop runs from elephant to lion to frog to bee and back to elephant. The elephant tramples the lion, the lion catches the frog, the frog snaps up the bee, and the bee gets past the elephant’s heavy defences. Cartoon matchups are welcome when the animation makes the reason obvious.

| Animal | Signature action | Tactical use |
| --- | --- | --- |
| Elephant | Charges and knocks opponents back | Break up a crowded push |
| Bee | Flies in for repeated stings | Harass slow, heavy animals |
| Frog | Snaps its tongue at passing insects | Intercept small flyers |
| Snake | Bites and leaves lingering venom | Wear down durable targets |
| Mongoose | Dodges and counters a strike | Hunt snakes |
| Eagle | Dives on exposed prey | Pick off snakes and small runners |
| Porcupine | Raises its quills | Punish repeated melee hits |
| Turtle | Withdraws into its shell | Hold ground until help arrives |
| Spider | Spins a slowing web | Catch fast runners |
| Rabbit | Dashes through an opening | Threaten an undefended flank |

Give each species a basic attack, a characteristic special, a passive trait and a movement behaviour where useful. Start with predictable outcomes and varied animation. A visible shell block or well-timed pounce should explain why a fight turned. Check for excessive stacking when several bonuses favour the same animal.

A **bestiary illustrated with the player’s own sketches** records discoveries, abilities, habitats and counters. Let players browse it between matches and see which animals they’ve yet to discover.

## The value of a better drawing

A quick sketch buys time. A carefully drawn creature should last longer. The three-animal limit gives players a reason to work on details when their side of the field is full.

Combine two signals in the first experiment.

- **Recognizability.** Use recognition confidence as a proxy for clarity. Calibrate it by species against real player drawings so an unusual pose or a difficult animal isn’t systematically penalized. Only a supported, confident guess unlocks deployment.
- **Meaningful detail.** Start with distinct contours, internal features and the distribution of marks. Reward details that preserve a coherent reading of the animal. Discount repeated hatching in one spot, retracing and splitting one line into many strokes. Compare this with a simple stroke-count baseline.

Show both signals as players draw. Smooth transient changes so a half-finished ear doesn’t make the projected stats flicker. Lock the stats on deployment. Test whether players can tell how to improve a sketch and whether the strongest strategy still involves drawing a recognizable animal.

| Sketch quality | Health | Strength |
| --- | ---: | ---: |
| Barely recognizable | 0.75× | 0.90× |
| Simple | 0.90× | 0.95× |
| Good | 1.00× | 1.00× |
| Detailed | 1.20× | 1.10× |
| Exceptional | 1.40× | 1.15× |

These are initial experiments. Weight health more heavily so extra care buys staying power while species counters remain important. Later, test anatomical completeness and a quality model trained on human preferences between sketches.

A more ambitious experiment is to let **proportions change abilities**. An oversized shell could improve protection, a longer horn could strengthen a charge, and broad wings could increase flight speed. Keep effects bounded and give ordinary stats when a feature can’t be located reliably. Two elephants drawn by different players could then fight differently.

## Visuals and animation

Preserve the actual strokes, odd proportions and expressions. Start with simple colour fills, team accents and pre-generated terrain. On impact, send fragments of nearby lines flying. Thin the remaining ink as health falls and unravel the drawing on defeat. Scatter copies of short segments so one hit can’t erase a single-stroke animal.

Build reusable motions for walking, hopping, slithering, swimming and flying. Layer wind-up, swipe, bite, kick, ram, recoil and recovery onto compatible rigs. A lion and tiger can share a swipe with different timing and reach. When a sketch lacks clear joints, animate the whole silhouette and anchor effects to its facing edge.

Park lightweight image generation for a later comparison. Judge it by how well players recognize their own creatures and whether it delays deployment.

## Other ways to play

- **Duel** is a short one-on-one mode. Try simultaneous ten-second drawing rounds, a shared reveal and a single clash. A win pushes the line toward the opponent. Two wins from centre breach the page.
- **Expedition** is a solo campaign across habitats. Teach counters with telegraphed opponents, then introduce more complex teams and opponents that adapt to past choices. Quests can offer specific challenges such as saving a breach with a turtle.
- **Phone controllers** let players sketch privately while a shared display shows the whole battlefield. Replay the last few strokes on the big screen as each creature enters.

## First playable build

Prove the continuous battle loop on one shared display and one habitat. Start with a small, connected subset of the roster that includes fast runners, defenders and several overlapping counters. Test six animals moving at once and two people drawing simultaneously.

Reuse the existing touch input, SketchNet and SigLIP recognition, geometry-based rigs and live actor renderer. Keep the pads independent and ignore recognition results for an older sketch. Separate simulation from rendering so an animation delay can’t decide a fight.

Benchmark the current recognizers on timed human sketches before fine-tuning. Measure mistakes and confidence by species, including unfinished drawings and scribbles. Compare animal-specific training and PenGPT augmentation on fresh human drawings if gaps remain.

### What to watch in playtests

- **Speed versus care.** Do players switch between quick counters and detailed reinforcements? Compare time spent drawing with survival, breaches and wins.
- **Variety.** Can players answer common threats in several ways? Track repeated picks and whether one easy doodle dominates. Try fatigue, ink costs or deployment delays individually only if the cap and quality bonuses prove insufficient.
- **Recovery.** Can a player with an empty field recover against three attackers? If leads become irreversible, test a small defensive advantage near home.
- **Readability.** Can players follow a decisive fight while sketching and explain why they lost? Check whether they recognize their own animals in a crowd and want to draw them again.
