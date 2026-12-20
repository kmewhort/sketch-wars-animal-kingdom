# Sketch Wars — Animal Kingdom implementation plan

**Playable build.** See [README](README.md) for the game service, controls and tests, [BDD scenarios](e2e/features) for executable requirements and [experiment results](docs/experiments/01-sketch-to-life.md) for the first GPU comparison. Unchecked items include partially implemented work and studies requiring people or hardware. The current roster has 50 species. There is no player override for guesses.

**Goal.** Two people draw simultaneously. Each watches their own lines peel off the pad, take a hit and fight for ground while they sketch a response. A three-second animal should sometimes be the best move. Spending twelve seconds on a magnificent one should sometimes save the match.

[CONCEPT.md](CONCEPT.md) defines the game. This plan incorporates the subsequent decision to test generated fill early and keep it optional. Continuous Battle comes first. The timed flag game belongs to Duel. Checkboxes track work in this repository. Numbers below are initial settings and proposed acceptance targets, subject to measurement.

## Delivery sequence

| Milestone | Depends on | Playable result or decision |
| --- | --- | --- |
| M0 · Foundations | — | Two drawing pads, replayable ink and a reproducible test set |
| M1 · Sketch to life | M0 | A single creature performs the complete visual lifecycle. Compare four looks. |
| M2 · Battle rules | M0 contracts | Six animals can fight to a result in a headless simulation |
| M3 · First shared-screen match | M1 procedural path + M2 | Two players can play, understand a breach and rematch without a GPU |
| M4 · Recognition and quality | M0 fixtures, then M3 | A drawing suggests a species and changes its combat stats |
| M5 · Living ecosystem | M3 + M4 | Overlapping counters, habitats, calibrated anatomy and a growing bestiary |
| M6 · Presentation and performance | M1 results + M3 | Polished local Battle, including optional Enchanted mode if it passes |
| M7 · Other ways to play | Stable Battle rules | Duel, Expedition and phone controllers, each independently playable |
| M8 · Release | Each candidate mode | Tested, installable builds with recovery and rollback |

Start M1 before building full combat. M2 and the M4 recognition benchmark can proceed while comparing visual backends. **First vertical slice ends at M3.** Test the drawing trade-off again at M4 before committing to a large roster. A failed generation experiment should cost no gameplay milestone.

## M0 · Establish the game and its inputs

### Repository boundaries

- [ ] Scaffold a Vite/TypeScript web app with Vitest, browser end-to-end tests and a lockfile. Add a Python service with pinned dependencies and pytest for recognition and optional texture jobs. Keep model weights and generated outputs outside Git.
- [ ] Document three launch profiles in README — local CPU development with deterministic fixtures, shared display with live recognition, and GPU lab with optional fill. Supply one start command per profile, sample environment settings, a health check and a recorded demo.
- [x] Keep game rules in a pure TypeScript package usable in a browser or Node. Initially the shared display owns the clock and state. Later controllers submit commands to that same host. Python returns suggestions and assets. Only the game host resolves a deployment.
- [x] Bundle animation and recognition modules with tests and record the initial file hashes. Verify that a fresh checkout runs independently.

| Proposed location | Responsibility |
| --- | --- |
| `packages/sim` | Battle and Duel rules, stats, targeting, action scheduler, deterministic replay |
| `packages/contracts` | Validated content, messages, sketch snapshots, event and save schemas |
| `web/src/input`, `web/src/ui` | Pointer ownership, pad state, HUD, accessibility, phone client |
| `web/src/actors`, `web/src/scene` | Rigs, motion clips, texture layers, camera, particles, sound |
| `services/art` | Python recognition, calibration and optional fill adapters |
| `content` | Species, traits, habitats, encounters, effects and localized names |
| `fixtures`, `tools`, `docs/experiments` | Cleared examples, replay runner, balance reports and experiment records |

### Reuse inventory

These modules handle drawing, recognition and rendering.

| Existing source | Reuse and changes |
| --- | --- |
| [Pen input](web/src/pad.ts) | Preserve coalesced samples and relative timing. Convert browser and kiosk events to the same pad coordinates. |
| [Animation core](web/src/core/animate-core.ts) and [tests](web/tests/animate.test.ts) | Reuse mask, mesh, family, rig, binding and pose calculations. Supply combat paths, facing and timing. |
| [Scene](web/src/scene.ts) and [texture rendering](web/src/render/textured-tri.ts) | Extract stroke and textured rendering. Replace dream-scene capture, healing, autonomous departure and landing with immutable actors. |
| [Animal reader](services/animals.py) | Wrap SketchNet and SigLIP candidate inference and evaluate the existing cascade. Both current inference paths use CUDA. Provide a fixture service for CPU development. |
| [Painting worker](services/paint.py) and [comparison](tools/compare.py) | Adapt conditioning for isolated animal textures. Benchmark separately from continuous scene generation. |

### Two pads and a fixture recorder

- [x] Bind pointer ID to its pad on down, capture until lift or cancellation, clip crossing strokes and keep UI taps separate. A pad contains one animal including disconnected eyes and whiskers. Support undo, clear and local erasure. Resolve erased geometry before recognition.
- [ ] Store normalized points with aspect ratio, width, pressure, relative milliseconds, stroke order and stable IDs. Keep the original vector drawing alongside derived geometry. Increment the revision on every edit, including undo. Reject empty or degenerate shapes gracefully.
- [ ] Build a lab page with record, import, replay at original speed, stepping, flip, scale and side-by-side renderers. Include a crossing-hands test, simultaneous finishes, palm erasure, resize, pointer cancellation and recovery after focus loss.
- [ ] Capture consenting examples for tiger, elephant, frog, snake and bird, at least three skill levels and two drawings per level per animal. Include open contours, one-stroke creatures, odd proportions, faces only, detached parts and backwards poses. Record intended species independently of predictions.

**Exit test.** Replay the same two-pad recording at different frame rates. Compare stroke order, timing and pad ownership. Repeat on the actual multitouch display. The earlier simultaneous-input test used synthetic scenarios.

## M1 · Experiment 01 — From sketch to life

Build a standalone scene with one real sketch, a neutral backdrop and a scripted opponent. A scrubber plays drawing, colour spread, emergence, locomotion, attack, hit, progressive damage, defeat and reset. Save a contact sheet and synchronized clips of identical poses for each input.

### Geometry and motion

- [x] Fit each sketch to a species-sized local box without stretching. Identify facing and ground contact. Permit manual flip in the lab. Keep disconnected stroke segments even when the largest connected mask supplies the body.
- [x] Derive a fill mask from enclosed regions. Close only small gaps in a temporary copy. For open or ambiguous silhouettes fall back to a brush wash along the strokes. Never flood the entire bounding rectangle.
- [ ] Bind the original strokes and texture mesh to the same rig. Implement walk, hop, slither and flap first. Use a whole-body spring, lean and recoil when joints are unreliable. Add debug overlays for anchors, mesh triangles, texture coordinates and feet.
- [ ] Author reusable anticipation, strike, impact and recovery clips. Attach effects to reliable mouth, foot or horn anchors, otherwise to the facing edge. Mirror poses for both sides. Test feet sliding, inverted faces, stretching, detached eyes and extreme aspect ratios.

### Four-way comparison

| Variant | Implementation | Question |
| --- | --- | --- |
| Ink | Original strokes, team accent, contact shadow | Is the silhouette readable at battlefield size? |
| Illustrated | Species palette, bounded watercolour fill, paper grain, highlight and shadow | Can this be the default on every machine? |
| Enchanted A | SD 1.5 + scribble ControlNet, test LCM settings and 256/384/512 px crops | Can a small generated texture add detail quickly enough? |
| Enchanted B | FLUX.2 klein at a supported size | How much visual improvement is available with more compute? |

- [ ] Use the same ink, palette brief, species, crop transform and motion for all variants. Record model versions, seeds, resolution, conditioning strength, steps, hardware, queue time, inference time, transfer cost and peak memory. Include cold and warm runs and two simultaneous requests.
- [ ] Generate once in the rest pose. Clip to the mask and keep original ink above the texture. Reject obvious extra anatomy, displaced features and background leakage during review. Measure alignment before clipping so the mask cannot conceal generator drift.
- [ ] Start procedural pigment spreading immediately from the ink. Crossfade an eligible texture while the actor moves. On impact, drain pigment locally and scatter copies of nearby line fragments. At low health reveal the drawing underneath. At zero, unravel the remaining strokes. Preserve eyes and identifying outlines until defeat.
- [ ] Store damage in rest-pose coordinates so wounds move with the body. Tie pigment coverage to current health and preserve existing damage during late texture swaps. A single-stroke animal must remain visible. Give successful breaches a distinct celebratory exit.
- [ ] Have drawers and observers rank unlabeled clips for authorship, appeal, motion, damage clarity and distracting changes. Include identification among several drawings of the same species. Compare preferences separately for simple and elaborate art.

**Decision.** Publish results in `docs/experiments/01-sketch-to-life.md` with representative failures. Keep Illustrated as the baseline. Advance generated fill to live testing if most drawers prefer it, at least 90% can identify their own sketch, and the texture usually arrives before first contact. If attractive but slow, test it in the bestiary or victory screen. If it changes the creature’s identity, keep it in the lab. No model training until these failure cases are understood.

## M2 · A deterministic continuous battlefield

### State and commands

- [ ] Use a fixed 30 Hz simulation with interpolated rendering. Store positions and timers in bounded integer units. Start with a 1,000-unit field and three depth bands. Configure speed so a typical unopposed crossing takes about 12 seconds. Measure against real drawing times.
- [ ] Define a match header with rules version, content hash, mode, habitat, seed and side assignments. A deployment command carries match ID, side, sequence, sketch ID and revision, selected species, entry band and a reference to the validated stat snapshot. Record the host acceptance tick.
- [ ] Store actor ID, side, species, sketch reference, locked stats, HP, position, target, action phase, cooldowns and status expiry. Emit ordered spawn, wind-up, strike, block, status, displacement, damage, defeat, breach and match-end events with tick, participants and cause.
- [x] Validate commands against the current match, occupied slots and unique sequence numbers. Admit at most three live actors per side. Keep the fourth drawing editable on the pad. A rejected or duplicate request must never erase ink or spawn twice.

### Tick order and combat

1. Accept commands for the tick, expire statuses and acquire valid targets from a shared snapshot.
2. Advance toward the opposing edge. Prioritize blocking enemies in the same band. Permit a nearby lateral assist only inside a limited radius. Give runners a narrower assist radius. Lock engagements until separation, defeat or interruption. Break equal-distance ties by stable actor ID.
3. Resolve contact using species-defined footprints and swept movement so fast creatures cannot pass through blockers. Offset friendly bodies for readability. Spread attackers around a target with bounded approach slots.
4. Advance wind-up, active and recovery timers. Recheck range at impact. Collect simultaneous strikes and damage-over-time effects before removing anyone. Both animals can land a final hit. Apply bounded knockback and slows with explicit immunity windows.
5. Remove defeated actors, then score surviving forward crossings once and retire the scorers. Resolve both sides’ lives together. Simultaneous final breaches draw the match. Stop accepting orders at match end.

Keep hit timing independent of clip length, mesh geometry, inference and frame rate. Emit reason codes for special interactions so the UI can show why a tongue caught a bee or a shell blocked a hit.

### First content pack

Start with a pond-edge habitat and these six species. The intended matchups below are hypotheses for the simulation harness. Keep ordinary attacks usable against every opponent.

| Species | Role and movement | First special | Intended answers |
| --- | --- | --- | --- |
| Rabbit | Fast flank runner, hops | Short burst in open space | Spider web, snake ambush |
| Turtle | Slow blocker, walks | Shell absorbs a telegraphed strike | Venom, repeated bee stings |
| Bee | Mobile harasser, hovers | Double sting with partial armour bypass | Frog tongue, spider web |
| Frog | Interceptor, hops | Long tongue against small flyers | Snake ambush, turtle block |
| Snake | Attrition fighter, slithers | Bite applies capped venom | Bee evasion, frog interrupt during wind-up |
| Spider | Lane controller, scuttles | Temporary slowing web | Turtle resists slow, frog reaches past web |

- [ ] Define base HP, power, move speed, reach, attack interval, wind-up, footprint, traits, active, passive and cooldown in content files. Start with a common baseline of 100 HP and 20 damage per second, then vary one axis at a time. Add a content validator for impossible timers, missing assets and circular effect triggers.
- [ ] Build a batch runner for all ordered pairs, mirrors, 2v1, 3v3, three attackers against an empty side, and scripted fast versus careful deployment. Export time to contact, time to kill, damage sources, surviving HP and breaches. Mirror sides and compare outcomes.
- [ ] Save compact replays of accepted inputs and stat snapshots. Compare periodic hashes and final results at simulated 15/30/60/120 FPS, with reordered inference replies and all art disabled.

**Exit test.** No duplicate breaches, slot leaks, invulnerable deadlocks or diverging replays. Cover simultaneous lethal hits, crossing on a lethal tick, status expiry, target death mid-wind-up and six-way contact.

## M3 · First complete shared-screen Battle

- [x] Build a landscape layout with two persistent end pads and an oblique centre field. Start with a 25/50/25 width split. Keep lives, three occupancy marks, undo, clear and Deploy close to each hand. Distinguish teams by shape and colour. Reserve a quiet strip for approaching threats.
- [x] Connect the pad state machine — empty → drawing → preview → deploy pending → accepted and cleared. Edits return preview to drawing. A pause only previews. A tap sends to centre, a drag previews a band and release commits. Cancelling a drag preserves ink. Flash an available slot without auto-sending a saved sketch.
- [x] Require the player to draw their animal. The field guide provides ideas and counters. Viewing a guide entry or Art lab example can never assign a fighter.
- [ ] Start a match with three lives each. Ease the actor from pad to field while simulation movement starts immediately. Sort by ground depth, separate overlapping health indicators and show a brief directional breach cue beside the affected pad.
- [ ] Add an untimed first launch against a practice opponent, pause/resume, restart, results showing the decisive drawing, and one-touch rematch with optional side swap. Pause the local simulation on hidden tab or disconnected display input. Resume with a short countdown.
- [ ] Instrument time drawing, deploy attempts, occupancy, selected bands, simultaneous fights, first breach, lives over time, winner and rematches. Record gameplay events locally without retaining identifiable artwork by default.

**Playtest.** Run at least six pairs through two matches each, swapping sides. Observe how often people look up, whether they can explain the last breach, how often they abandon a drawing, and if they choose a rematch. Compare fixed stats with quality bonuses using the same drawing-only input. Target a three-to-five-minute Battle. If players miss the action, adjust travel time, warnings and clash duration before adding more effects. If play stalls, inspect targeting and defensive sustain before adding a match timer.

## M4 · Recognition, quality and drawing as a resource

### Recognition service

- [ ] Send the current drawing on pen-up after a short adjustable debounce, initially 200 ms. Include match, pad, sketch and revision IDs, ordered strokes and coordinate scale. Keep one running and one latest pending request per pad. Schedule fairly. Drop responses that no longer match all four IDs.
- [ ] Benchmark SketchNet alone, SigLIP alone and the current cascade on identical data. Preserve full-vocabulary scores, abstentions and unsupported labels before mapping aliases to the playable roster. Request enough candidates to measure misses. Avoid forcing an unrelated object into the closest available species.
- [x] Return ranked candidates to the client. Only accept a supported top guess with sufficient evidence. Display a single name. A player must edit the drawing to steer it. Block unsupported and uncertain launches.
- [x] Lock the visible stats at deployment. Preserve ink and retry an unavailable reader. Keep an offline shape-matching mode for local builds. All modes enforce drawing-only selection.
- [ ] For the pilot collect 12 drawers × 6 species × 3 attempts at varied speeds, plus incomplete prefixes, wrong species, scribbles and deliberate confusions. Label from prompted intent. Split by drawer before fitting calibration, including every prefix of a drawing in the same split. Expand the dataset before claiming per-species reliability.
- [ ] Report top-1, top-3, abstention, false confident claims on negatives, edits before recognition, time to stable guess and calibration by species, device and pose. Start with shared calibration until per-species samples support estimates. Pilot target is 90% top-three coverage overall with no species below 80%. Report counts alongside rates.
- [ ] For consistent failures, try vocabulary aliases and raster changes, then animal-specific fine-tuning of SketchNet or SigLIP. Compare human-only training with re-timed PenGPT augmentation on untouched human drawings. Track regressions on old animals and unknowns. See [training and evaluation](docs/experiments/03-animals.md).

### Score the drawing

- [ ] Normalize scale and sampling density. Estimate unique contour length, occupied interior regions, distinct local features and spread of meaningful marks. Deduplicate retracing and near-identical segments. Compare with raw stroke count. Treat small dots carefully so eyes and whiskers count.
- [ ] Start with calibrated recognizability R and normalized meaningful detail D, both in [0,1]. Test `Q = 0.6R + 0.4D × R` against fixed stats, recognition alone and detail alone. This dampens the reward for clutter when the sketch loses coherence. Inspect bias against minimalist species. Keep weights in configuration.
- [x] Interpolate between the following provisional anchors. Display recognition and detail separately alongside projected HP and power. Use a short display smoothing window and a single shared preview/commit calculation. Explain a changed stat with a short cue. Never reward waiting by itself.

| Q | 0 | 0.25 | 0.50 | 0.75 | 1 |
| --- | ---: | ---: | ---: | ---: | ---: |
| HP multiplier | 0.75 | 0.90 | 1.00 | 1.20 | 1.40 |
| Power multiplier | 0.90 | 0.95 | 1.00 | 1.10 | 1.15 |

- [ ] Apply quality once at spawn. Then apply bounded habitat and reliable anatomy adjustments. At impact apply matchup effects, armour and status rules. Give overlapping trait and predator bonuses a shared cap. Log the breakdown and round only at defined steps.
- [ ] Replay identical ink with split strokes, extra samples, resized bounds and repeated hatching. Target under 5% HP change for equivalent geometry. Compare rushed, careful and ornamented versions drawn by the same person. Check whether deliberate scribbling, always accepting the top guess or forcing fallback becomes optimal.
- [ ] Counterbalance quality-on and fixed-stat matches. Compare drawing time, variety, wins by species, recognition errors, frustration and whether players sometimes choose speed and sometimes care. If confidence rewards model familiarity more than human judgments, narrow its range and test a separate quality model trained on consented pairwise ratings.

**Exit test.** Both pads can draw, refine and deploy under concurrent inference. Late results, loss of service and forced errors do not swap drawings, grant automatic maximum confidence or change deployed stats. Publish a per-species report and a decision on the quality formula.

## M5 · Expand the ecosystem and player expression

[Ecosystem expansion results](docs/experiments/02-ecosystem.md) cover the selection screen, matchup matrix and formations. The release uses the existing saved species indices. Remaining work includes authoring tools, more human drawings and targeted anatomy calibration.

### Content pipeline and balance

- [x] Expand from 15 to 24 fighters. Add two Expedition chapters and preserve old save slots.
- [x] Let players compare animals, terrain and quality in an isolated field-guide fight with scrubbing and replay export. Include discovery and habitat filters.
- [x] Check all 2,304 ordered habitat matchups, generate the measured counter graph and compare three attack formations at three head starts.

- [ ] Author a species record with stable ID, display names, aliases, recognition coverage, animation family, anchor overrides, base stats, traits, abilities, habitat tags, palette, sound and short counter explanations. Resolve names independently of the movement family. Add a generic motion fallback for an unfamiliar label.
- [ ] Extend the field-guide viewer with developer-only base stat editing, rig overlays and a mirror control.
- [x] Add elephant charge, lion pounce, eagle dive, mongoose dodge and porcupine quills next. Validate the elephant → lion → frog → bee → elephant loop and at least one alternate counter for each member. Add tiger, giraffe, rhino and aquatic animals as new motion and habitat tests.
- [ ] Grow in packs toward dozens of species. Before scaling toward hundreds, require recognizable examples, fast and careful human fixtures, legible attacks, a bestiary entry and multiple tested answers per common threat, including an easy sketch. Track confusion pairs and accessible alternatives by habitat.
- [ ] Add prepainted grassland, forest and wetland scenes after the pond. Define habitat affinities in data. Start with one small visible benefit per native species, such as 5% movement speed. Preview before launch, briefly announce at spawn, and rerun the matchup matrix per terrain. Keep every starter usable.
- [ ] Simulate repeated cheap units, mixed teams, coordinated focus fire, uncontested flank runs and recovery from a three-to-zero field. If one strategy dominates, vary one rule per trial. Compare fatigue, ink costs or summon delay for spam, and a modest home defence advantage for runaway leads. Preserve an unrestricted baseline.

### Experiment 02 — Anatomy changes tactics

- [ ] Start with shell/body ratio for turtle defence, leg/body ratio for frog jump and wing/body ratio for bird mobility. Later test horn reach and neck reach. Detect parts in sketch-local coordinates and normalize to the creature, independent of screen size.
- [ ] Hand-annotate a test subset for part presence, endpoints and plausible ranges. Compare rig heuristics with annotations across poses. Give ambiguous, missing or disconnected features neutral stats. Provide a preview overlay showing what the game measured.
- [ ] Trial bounded effects of up to ±10% on one ability per animal. Keep contact footprints stable. Check that a single stray mark cannot create unlimited range or speed. Compare two same-species drawings in a controlled duel and ask players to predict the difference.
- [ ] Enable a feature per species only when detection is reliable and players can intentionally reproduce the effect. Keep anatomical completeness separate from detail to avoid paying twice for the same marks.

### Bestiary and persistence

- [ ] Unlock an entry on the first successful deployment. Store the player's chosen vector drawing, species, known habits, counter examples, habitat preferences and discovery history. Replay a short motion on opening. Let players replace the featured sketch and browse undiscovered silhouettes.
- [ ] Use versioned local storage for settings and IndexedDB for sketch collections, campaign state and optional replay art. Provide export, reset and migration tests. Use ephemeral guest profiles on shared installations. Keep player collections separate and clear guests between sessions.
- [ ] Unlock cosmetic styles and discoveries without giving a returning local player stronger base stats. Test collection recovery after reload, full storage, a changed roster and deleted artwork.

## M6 · Make Battle feel finished

- [ ] Establish a storybook art guide covering ink weight, paper grain, palette, scale, lighting, depth and contrast. Keep terrain motion subtle behind combat. Test all six actors at the smallest supported size. Preserve unusual proportions and faces.
- [ ] Complete walk, hop, scuttle, slither, swim, hover and flight cycles. Build bite, tongue, punch, kick, ram, swipe, web, sting, block and recoil clips from shared primitives. Add idle blinks and breathing. Synchronize footsteps, paper rustle, impacts, warning tones and breach sounds to event ticks.
- [ ] Provide high contrast, non-colour team cues, reduced motion and particles, independent sound levels, large touch targets, keyboard controls and left/right UI mirroring. Check that sound-off players notice threats and that colour-blind players can identify both sides.
- [ ] If M1 passes, expose Ink, Illustrated and optional Enchanted settings. Schedule one texture job per locked sketch at lower priority than recognition. Key results by match, actor, sketch digest, backend and style. Discard expired jobs, bound the queue, release textures on retirement and prioritize fair service across sides. Test sustained load before sharing a GPU. Fall back to Illustrated on overload or timeout.
- [ ] Profile six moving actors plus simultaneous drawing, two recognition requests, texture arrival and heavy particles. Move mesh preparation off the main thread if needed. Compare Canvas2D against batched WebGL for textures. Reduce particle count, mesh density and fill quality before reducing input responsiveness.

| Proposed budget on target display | How to verify |
| --- | --- |
| 60 FPS goal, p95 frame ≤ 20 ms, sustained floor 30 FPS | 20-minute six-actor replay with frame-time histogram and memory samples |
| p95 pointer to visible ink ≤ 50 ms | Trace event to presentation and spot-check with display capture |
| p95 Deploy to visible emergence ≤ 100 ms | Measure accepted deployments with cold and warm art services |
| p95 pen-up to suggestion ≤ 500 ms including debounce | Two real drawers, recognition alone and under fill load |
| Zero simulation divergence | Replay identical accepted commands with each visual mode and dropped frames |

Record hardware, resolution, browser, model builds and network conditions with every run. The live animation measurements are a useful comparison point. Re-measure on the intended display before setting release budgets.

## M7 · Extend the same game into three formats

### Duel

- [x] Reuse pads, scoring, actor rendering and combat. Replace continuous arrival with simultaneous drawing rounds. Start with ten seconds, adjustable after observing beginners. Show ready and lock both choices together on timeout or when both are ready.
- [x] Reveal both drawings, settle one clash and move the flag one step toward the loser. Start at centre. A second win toward the same edge breaches and resets to centre. A tie holds the flag. One empty pad forfeits a clash, two empty pads replay the round. Start with three breaches to win.
- [ ] Prevent a late recognition response from changing a reveal. Test tied knockouts, repeated ties, missed deadlines, hidden choices on phones and early ready. Compare match duration, perceived fairness and rematch requests against Battle.

### Expedition

- [x] Implement a bot that submits ordinary deployment commands from a curated sketch library. Schedule drawing time and quality from sampled human trials. Limit it to visible battlefield state and previously revealed animals. Record its decisions for replay.
- [ ] Create an encounter schema with habitat, roster, objectives, starting lives, opponent policy, difficulty, rewards and next nodes. Begin with three lessons — stop a telegraphed bee, race a turtle on another flank, then respond to a mixed push.
- [ ] Expand into habitat chapters. Increase difficulty through shorter tells, stronger compositions and adaptation to previous choices. Add optional quests such as stopping a breach with a turtle or winning with three different species.
- [ ] Save progress after each encounter. Offer retry, a counter hint based on the decisive clash and a bestiary shortcut. Test completion with starter animals, migration after content updates and bot fairness under identical inputs.

### Phone controllers and shared display

- [ ] Start with one local host, one spectator screen and two private browser pads. Add a session relay with a short-lived QR join link, side assignment, reconnect token and visible connection status. Keep shared-display play available without a network.
- [ ] Send sequenced stroke batches for preview and a complete revision on deploy. Acknowledge the authoritative command and resync from the latest snapshot after reconnect. Deduplicate retries. Enforce side ownership, message sizes, rates, supported coordinate ranges and roster IDs. Compute combat stats on the host.
- [ ] Show recognition, quality, lane choice, lives and threat cues on each phone. Keep unreleased sketches private. Replay the final few strokes on the large screen as the actor enters without delaying simulation.
- [ ] Test real iOS and Android browsers, orientation changes, packet delay, duplicate sends, sleeping phones, reconnect and host reset. Pause on a lost controller with a visible grace period and allow local takeover. Expire room data at session end. Public matchmaking is a separate future decision.

## M8 · Verification and release

### Test ladder

| Cadence | Coverage | Evidence |
| --- | --- | --- |
| Every change | Type checks, unit tests, schema validation, deterministic replays, service tests with mocks | CI results and replay hashes |
| Every playable build | Two-pad browser flow through results and rematch, offline recovery, stale revisions, visual snapshots | Browser trace and selected frames |
| Every content or model change | Counter matrix, timing distributions, unknowns, recognition by species, drawing exploits and old saves | Versioned comparison against previous build |
| Every GPU or renderer change | Identical lifecycle fixtures, six-actor soak and model contention | Timing report, memory trace and synchronized clips |
| Release candidate | Real hardware, guest reset, phone interruption, campaign saves, accessibility and fresh install | Checklist by supported device and mode |

- [ ] Keep separate switches for quality scoring, anatomy, habitat effects, generated fill and controllers. Include content, service and model version identifiers in diagnostic reports. Log aggregate counters by default. Make raw stroke recording opt-in and deletable.
- [ ] Package a static web build, optional recognition/fill service and optional controller relay. Document display calibration, model setup, asset and model permissions, GPU memory expectations, start/stop, health checks, offline fallback, guest reset and troubleshooting.
- [ ] Run a clean-machine install, a one-hour public-display soak and repeated rapid rematches. Test unplugged network, inference timeout, GPU failure, missing audio, corrupt saves and reload during a match. Verify no previous guest artwork survives reset.
- [ ] Tag a known-good build with matching content and model manifests. Rehearse restoring it while preserving compatible saves. Ship local Battle independently once its gates pass. Qualify Duel, Expedition, phone control and Enchanted individually.

### Decisions to record after each playtest

Use a dated experiment note with build, hypothesis, sample, control, observed failures, measurements, decision and next change. Compare one design change at a time where possible.

| Question | Evidence that should change the design |
| --- | --- |
| Does drawing justify the effort? | Players rarely recognize or remember their creatures. Check latency and authorship first. |
| Is there a real speed–care trade-off? | The same sketch duration or repeated species wins regardless of field state. Revisit quality curves, travel and occupancy. |
| Are counters discoverable? | Players repeatedly lose without identifying the cause. Improve attack tells and bestiary examples before adding exceptions. |
| Can a losing player recover? | An early breach reliably predicts a sweep. Replay those matches with one defensive change. |
| Does generated fill earn its cost? | Drawers lose sight of their marks, miss impacts or wait longer for predictions. Keep the procedural path or move generation to portraits. |
| Can players watch and draw? | They consistently miss decisive clashes. Reduce density, increase warning time or slow movement before increasing the actor cap. |

## First implementation queue

1. [ ] Bootstrap the workspace, schemas and two-pad recorder. Save one synchronized two-player fixture.
2. [ ] Extract and test the rig and lines renderer. Animate a frog and a one-stroke snake from those fixtures.
3. [x] Add the lifecycle scrubber, Illustrated fill and damage reveal. Capture the five-species comparison set.
4. [x] Run the two optional fill adapters on that set and publish the comparison. In parallel, implement the tick loop and mirrored matchup runner.
5. [ ] Finish a three-life match on the physical shared display and run the first paired playtest with drawing-only deployment.
6. [ ] Integrate the recognition baseline and projected quality stats. Replay the same fixtures and repeat the playtest before expanding content.
