# Testing Sketch Wars

Run `MODEL_URL=http://127.0.0.1:8094 npm run verify` on the GPU host. This starts the scenario host on loopback port 18194. npm run verify also works without a GPU, skipping the four @models scenarios. Chrome and Node 24 are required. No existing game room is used by the tests.

## BDD workflow

1. Write the player-visible outcome in a feature under [e2e/features](../e2e/features). Include a failure or recovery path. Use an outline for devices, habitat variations or repeated input cases.
2. Reuse domain actions in [steps.ts](../e2e/steps.ts). Generate with `npx bddgen`. Missing steps fail generation. Do not edit the generated specs.
3. Run `npx playwright test -g 'phrase from the scenario'` following a build. Type-check the step definitions with `npx tsc -p e2e --noEmit`. Then run the whole suite. Browser failures retain traces and screenshots.
4. Put any new game rule under a fast unit test too. Verify both sides, simultaneous effects, invalid commands, repeated input and any affected replay or save boundaries.

| Scenario set | Responsibilities |
| --- | --- |
| Drawing | Supported, unsupported and uncertain recognition, steering by editing, delayed results, retry, no picker, guide isolation, capture, undo, erasure, simultaneous touches and viewport sizes |
| Battle | Slots, contact, breaches, restart, pause, three-heart victory, keyboard controls, replay download and seek, rematch and per-player collections |
| Modes | Duel lock, timeout, ground and victory, Expedition win and loss, saved progress, guest privacy, Art lab, texture fallback, preferences and habitats |
| Ecosystem | New arrivals, discovery filters, isolated practice, quality settings, campaign migration and a live test of nine field-guide sketches |
| Network | Private drawing, room capacity, two-controller play, disconnection, bad messages, closed rooms and two live model checks |

## Test boundaries

Deterministic cases hold animation time still between explicit advances. They exercise the game loop by calling queued animation callbacks and letting the browser render. Async input processing and WebSockets run on wall time. This checks logic, not rendering performance. The trajectory helper dispatches pen samples with original coordinates and timing. Browser multi-touch and mouse scenarios cover actual pointer capture separately. The live reader scenario creates a fresh browser context with no mocked endpoints or time controls.

The Vitest suites cover all ordered species pairs in four habitats, shared-tick resolution, effects, scoring, state restoration, hostile or malformed inputs, timing, animation geometry, shape similarity, aliases, unavailable recognition and content invariants. A full matrix at neutral quality cannot prove strategic balance at different drawing speeds.

Remaining release checks include real simultaneous hands, a calibrated kiosk, actual iOS and Android devices, diverse human drawings at game speed, gameplay with imperfect Wi-Fi, long-run frame-time and memory profiling, and guest-storage recovery. Track those separately from deterministic test counts.
