# Ecosystem expansion · 24 animals

## Live check after deployment

With all 24 animals active, the GPU reader identified all nine new field-guide drawings. On a separate QuickDraw slice starting at offset 60, it identified 161 of 180 animal sketches correctly (89.4%), misidentified five and abstained on 14. Three errors involved crab sketches, twice read as spider and once as frog. Two of 120 unrelated drawings passed the animal gate. These samples help track regressions. We still need to measure recognition during timed play on touchscreens.

Run this on the GPU host with the game service active to repeat the sample.

```sh
CANDIDATES=cat,bat,butterfly,snail,crab,octopus,shark,whale,pig OFFSET=60 python tools/live_read.py
```

## Choosing the pack

The original GPU route on the GPU host read 20 time-ordered QuickDraw sketches for each of 18 candidates, starting at offset 40. A correct result means the first species matched and reached the game's 0.22 confidence gate. The original recognition vocabulary included names outside the original playable set. The screen estimates recognition before promotion to the active roster. These are small exploratory samples, not new playtests or held-out accuracy estimates.

| Added species | Correct / 20 | Special |
| --- | ---: | --- |
| Cat | 15 | Double opening swipe |
| Bat | 17 | Interrupt every third attack |
| Butterfly | 15 | Evade first attack |
| Snail | 18 | Guard first strike and resist slows |
| Crab | 13 | Slow on contact |
| Octopus | 18 | Weaken enemy hits with ink |
| Shark | 16 | Stronger bite against wounded prey |
| Whale | 16 | Push on alternating strikes |
| Pig | 15 | Sprint with a stronger opening hit |

The pack mixes easy recognizable shapes with tactical variety. Crab adds a controller despite a lower initial score. Other candidates were dog (7), mouse (7), owl (10), crocodile (2), duck (9), bear (1), panda (14), monkey (12) and zebra (14). The original screening output is reports/screening.txt on the GPU host. The Playwright suite separately submits the nine original field-guide illustrations to the live recognizer.

## Balance and positioning

Run `npm run balance`. Each matchup starts in the middle lane at quality 0.5 with neutral anatomy. The engine advances until first defeat or double knockout. All 24 × 24 × 4 matchups resolved, with mirror symmetry and all advertised counters winning. The generated reports/counters.json lists all measured wins by habitat. Some species win many fights but take considerably longer to cross the field. This matrix does not establish overall win rates.

The formation experiment gives each side three units. An attacker repeats a species. The defending team chooses the first three listed answers, cycling when necessary. Every species and habitat is tested with a zero, three or six second head start for the attacker. The result compares breaches after the wave clears. No player draws during the run.

| Formation | Defender wins out of 96 at 0 s | 3 s | 6 s |
| --- | ---: | ---: | ---: |
| One attacker and defender per lane | 96 | 96 | 96 |
| Both teams concentrate in middle | 87 | 96 | 96 |
| Teams pass in opposite outer lanes | 0 | 0 | 0 |

All opposite-flank outcomes were draws. These results show that group targeting can change the outcome even with individually effective counters. They give the defender three ready-made responses simultaneously. A human has to draw them one at a time. Test real recovery from an empty field before adding a defensive buff.
