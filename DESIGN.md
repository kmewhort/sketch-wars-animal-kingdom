# Sketch Wars — Animal Kingdom

*Design proposal for the first playable match. Keep [the original pitch](CONCEPT.md) as the record of the broader idea.*

Draw an animal, watch it peel off the page, and help it break through the other player's sketchbook. The best moment should be when someone says “That’s **my** ridiculous frog” and then, a few seconds later, “Oh no, she drew a turtle.”

## What I’d keep and what I’d change

Keep the side pads, the race across the middle, automatic contact fights and the flying bits of ink. A breach gives a little animal a way to win without killing everything. Ink coming loose makes damage personal. Give that effect the first art budget.

The biggest design risk is that the better you get at this game, the less you draw. If a three-stroke bee works, a player can spend the match making the same three strokes as fast as possible. Counting lines invites frantic hatching. Giving health for model confidence rewards drawing whatever the model finds easiest. A food chain with a strongest predator gives everyone the same animal to practise.

Start with **one summon per player per beat**, a few animals that beat one another for visible reasons, and time to personalize each one. Then test whether players want to make a drawing decision *during* the fight. If all the strategy is in selecting a species, the sketch can start feeling like a password.

## Play one match

Two players stand side by side at a shared display. Each has a permanent drawing pad at their end. The middle is a single path across a pond, with a page edge to breach at each end. Keep the drawing pads clear of combat and put the score and countdown next to each pad so players can watch their hands.

1. **Draw.** Give both players a pencil countdown, initially 10 seconds. Show three little field-guide examples. One pad holds one creature, including disconnected eyes, feet and decorative marks. Undo and clear are local. A pause previews a name and makes the ink wiggle. It never sends an unfinished animal.
2. **Commit.** Tap the suggested name to ready up. The other two species are always one tap away. Keep the drawing exactly as made. A player can change their mind until lock. If both are ready, launch immediately. Otherwise launch ready creatures at the bell. A player still drawing keeps their ink for the next beat. Never silently send a guess. Teach this with an untimed practice launch.
3. **Reveal.** Both creatures leap out together. Show the species icon, team-coloured outline and three ink drops of health. Hide the opponent’s selected icon until launch. On a shared screen people can still peek at the sketch. Let that be part of the fun and watch for players waiting to commit.
4. **Clash.** Resolve the encounter while both players are looking up. Show a short wind-up, impact, ink spray and recoil. The winner carries your team’s flag forward and stays there waving it until the next clash.
5. **Respond.** Freeze the field while the next drawings are made. A flag at your page edge warns that losing the next clash will cost you a page. Win to push it back to centre. A breach resets the flag to centre. First to tear three pages wins.

Treat ten seconds as a test value. Time actual people drawing all three animals before tuning the clock. If beginners spend the whole match missing launches, try waiting for both players with no timer. If the reveal keeps interrupting people who want to draw, try continuous play with a single ready slot and the same release cadence.

### The first pond roster

Use the same health, travel speed and basic attack for all three at first. Every exchange deals one damage each way simultaneously, except for a special on the first exchange of each duel. Stop when either animal hits zero. A mirror match splatters both.

| Animal | What you see | What it does |
| --- | --- | --- |
| Frog | Tongue snaps out and catches the bee | Hits bee for two on the first exchange |
| Turtle | Frog’s tongue bounces off the shell | Blocks frog’s first hit |
| Bee | Darts around the shell and stings twice | Hits turtle for two on the first exchange |

At full health each winner has one drop left. Show each relationship on the drawing pad with a tiny illustrated action. The bee’s move is a cartoon rule. Don’t present the triangle as a biology lesson.

### A paper version you can actually play

Use two pencils, scraps for animals, three coins per player for pages, and a marker on a path with three spots — left edge, middle, right edge. Start in the middle. Draw simultaneously. Each beat brings two fresh animals to the marker. The previous flag carrier hands off and retires.

- Move the marker one spot toward the loser. Moving beyond an edge scores one page and resets to centre. A lone arrival wins automatically.
- A draw or two empty pads leave the marker in place. A tie at your edge buys time but leaves the threat intact.
- From centre, two wins in the same direction breach a page. From your own edge, you need three. Count how often a whole match stalls around the middle.

**Example.** Left’s frog catches right’s bee and plants the flag at the right edge. Right expects another frog and draws a turtle. Left anticipates the shell and sends a bee. Its double sting opens the fight, the turtle bursts into pencil shavings and right loses a page. Had left repeated frog, the tongue would have bounced off and the flag would be back at centre.

**The alternative worth testing** is letting wounded winners stay and fight reinforcements, as in the pitch. With these numbers every normal winner has one drop left. Even a fresh animal it counters can finish it. If you try this version, let a second win at the same edge score even if the original attacker died and a reinforcement won. Watch whether people enjoy following individual survivors enough to justify the extra fight.

**The main risk with the flag** is that the three matchups reduce to rock-paper-scissors. Test whether reading the other player’s emerging sketch and bluffing with your own are fun. If the best tactic is always waiting to see what the other person draws and tapping a counter, move species commitment to the first stroke in a comparison round. That trades away automatic identification, so keep the two versions separate.

## Make the drawing matter

The first test deliberately allows a scribble plus a species tap. This isolates whether drawing your own fighters is rewarding. Count how often people exploit that shortcut. If they do, I’d test this before training a stricter judge.

**Try a shared starting doodle first.** Give both pads the same two circles. One player turns them into frog eyes, the other into a bee’s wings. Next beat, give them a long arch that could become a shell or a back. Keep the starter strokes faint until launch, then animate them as part of the animal. Watch for the moment a player spots a clever transformation on the other side and wants another turn. This gives every round a small creative puzzle and makes an opening shape ambiguous to a peeking opponent. Test for accidental bias by tallying picks by starter shape. Allow a blank-page option.

**For a more tactical version, draw one extra stroke on purpose.** After readying, offer a choice of two illustrated marks. Draw a shield arc to absorb one damage in the first exchange, or a speed streak to deal one extra damage in that exchange. The selected tool supplies the meaning. The player's stroke becomes the actual shield that cracks or the streak that lashes forward. Spend the mark once per creature. Introduce this as a separate playtest with the same roster. Check whether one choice dominates and whether players look up to see their stroke fire. If both effects just cancel every time, cut them.

Keep cosmetic detail free. Preserve the wonky ear, initials and smile. Scatter short **copies** of nearby stroke segments on impact, thin the outline with damage, and let the whole drawing unravel at zero. Removing an entire original stroke can erase a one-line animal on the first hit. Keep the original intact for a post-match bestiary showing both players’ drawings and the decisive clash.

## What the existing canvas buys us

| Reuse | Change for the game |
| --- | --- |
| Simultaneous drawing and the touch input | Bind a pointer to its starting pad until lift. Clip at the boundary. Explicit pads remove the need to infer ownership by proximity. Test real hands crossing and palm erasure. |
| SketchNet and SigLIP cascade | Rank roster suggestions using existing scores and aliases. Retain an unknown option before normalizing over three animals. Tag guesses by pad and drawing revision. Ignore late replies after edits or lock. Keep selection usable offline. |
| [Geometry and motion](web/src/core/animate-core.ts) | Reuse mask, rig, binding and pose. Frog is a hopper, bee an insect, turtle a quadruped. The heuristics don’t promise a reliable mouth or joint for every animal. Start with whole-body anticipation and recoil, anchor effects on the facing edge, and bounce the intact drawing if the rig fails. |
| Live actor layer and timing | Render original lines immediately. In the reported headless test, lines took under 0.2 ms to draw and painted cut-outs cost 40–145 ms to build. The kiosk’s 6–19 second animal starts included its own waiting and painting rules. Bypass those triggers. Measure game latency separately. |

The live smoke test animated 11 of 17 mixed fixtures. Frog and bee worked, a cat was called frog, and turtle needs testing. This is useful evidence for a prototype, far too small to estimate game accuracy.

**Before training anything**, collect a small timed set from people outside the project. Try 10 players × 3 animals × 3 attempts, plus unfinished drawings, unrelated animals and scribbles. Compare existing SketchNet, SigLIP and the combined suggestions on identical ink. Record first guess, correction taps, time to ready, false confident suggestions and failures by species. Keep whole players separate when tuning and testing. A player’s correction can be strategic, so use prompted trials for ground truth. PenGPT’s held-out pilot showed some transfer with re-timing, with a large gap to familiar classes. Use generated data for specific gaps and judge gains on fresh human sketches.

Keep game state independent of rendering. A small deterministic resolver takes the previous edge state and two locked choices and emits ordered combat events. Replay the same events for animation, tests, a phone spectator display or a campaign opponent. No GPU result determines a hit. Start with team-coloured fills and a prepainted pond. Try generated portraits in the bestiary, where a late image can’t hold up a match. Compare whether players still recognize their own work.

## Where to expand

- **Expedition** fits a series of habitat encounters. Use **quests** for specific objectives like saving a page with a turtle. Start against a pond opponent that telegraphs its pick, then one that repeats a learnable pattern, then one reacting to past choices. Lock its move before reading the player's current ink. Let players unlock habitats and sketchbook effects.
- **Habitats** can change one shared rule. For example, a muddy bank makes the flag slide back to centre on a tied clash. Show the slide on the ground before the first launch. Avoid stacking habitat, predator, drawing quality and random hit bonuses. A player should be able to explain a loss by pointing at the screen.
- **More animals** can share moves and rigs. A rabbit could share the frog’s hop but needs a convincing way to counter a bee. Add species when they produce an interesting choice or a drawing people love. If players want simultaneous fights, try two clearly marked paths with a launch flick to choose one before tackling free movement and retargeting.
- **Phones** solve private commitment and crowded hands. Start shared so everyone sees a drawing become a fighter. On phones, replay the last few strokes on the big screen before the animal jumps out.

## First test decision

Play six short matches with three pairs, swapping sides. Record timeouts, deliberate scribbles, repeated picks, clean breaches versus missed launches and the longest scoreless stretch. Ask each player to explain the last loss and identify their creature without its label. Offer an immediate rematch.

The strongest comparison is one match with printed animal cards and one with drawings, alternating which goes first. If players prefer cards, find out whether drawing was slow, recognition got in the way, or the ink felt irrelevant. Those call for different fixes. Build the digital clash first if people want to keep their drawings and see them fight again.
