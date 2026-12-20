# Sketch to life · first pass on the GPU host

## What was measured

On 17 December 2026 the appearance runner processed the first three drawings in each local QuickDraw archive for tiger, elephant, frog, snake and bird. Each drawing used a centred square crop, fixed seed 81, and the same input geometry for each backend. These are 15 exploratory samples, not a user study. The game’s GPU services were resident during the experiment. Hardware was a 24 GB RTX 3090 Ti.

| Renderer | Output size | Median seconds per image, 15 calls |
| --- | ---: | ---: |
| DreamShaper 7, SD 1.5 scribble ControlNet and LCM | 256 | 0.192 |
| Same | 384 | 0.273 |
| Same | 512 | 0.446 |
| FLUX.2 klein 4B with model CPU offload | 512 | 10.269 |

The timer includes preparing the input and generating the image, excluding model construction, encoding the saved file, network transport and browser rendering. Klein used model offload to coexist with the service. Its first call took 70.905 s. Results should not be extrapolated to a dedicated, fully GPU-resident configuration. Four SD calls returned a black safety-filter placeholder. The live worker treats an empty texture as unavailable.

For a visual check, the first drawing of each species was compared against raw 384 px ControlNet and 512 px klein outputs. Both models added detail, but the simple bird outline became a complete painted bird, and the elephant acquired features beyond the drawn contours. Clipping and retaining the original line layer are important. The game uses 384 px ControlNet as an optional texture. Illustrated remains the default. No blind preference or authorship study has been conducted.

## Recognition check

CPU SketchNet on the first 20 local QuickDraw examples of each label with exact full-vocabulary matches, before adding SigLIP or game aliases. This tests the pipeline on available data. There is no claim of a held-out test split.

| Label | Top 1 / 20 | Top 3 / 20 |
| --- | ---: | ---: |
| frog | 12 | 18 |
| bee | 19 | 19 |
| sea turtle | 19 | 20 |
| rabbit | 18 | 18 |
| snake | 18 | 19 |
| spider | 16 | 18 |
| elephant | 17 | 19 |
| lion | 17 | 17 |
| bird | 6 | 16 |
| tiger | 13 | 19 |
| fish | 19 | 20 |
| giraffe | 19 | 20 |

Median CPU times by class ranged from 34.4 to 63.6 ms. The live service uses GPU SketchNet with the existing SigLIP reader for uncertain cases. No player can select a runner-up. Timed tests with new people are needed to choose thresholds and evaluate how often adding detail resolves a miss.

## Reproduce

Run in the repository on the GPU host with available compute. The comparison writes images and timing JSON to reports/appearance. The offline comparison loads an additional model and can take several minutes.

```sh
python tools/benchmark.py
set -a
source services/gpu.env
"$SKETCH_PYTHON" tools/compare.py sd
"$SKETCH_PYTHON" tools/compare.py klein
```

## Live routing experiment

The original canvas route handed all SketchNet guesses below 0.90 to SigLIP. The game already accepts a known top label at 0.22. We tested keeping the first SketchNet label when it belongs to the roster and meets the game threshold. SigLIP still handles uncertain sketches. The game abstains on an unsupported winner. Only a new edit can steer the guess.

Using the same 12 QuickDraw categories above, we compared 20 examples per class at offsets 0 and 20. Each run also used 20 examples from each of apple, cat, tree, sun, car and house as unsupported drawings. These two samples are disjoint from each other. They are not a held-out training split. Game aliases include sea turtle → turtle and bird → eagle. Results measure recognition and acceptance, independent of combat quality.

| Sample | Route | Correct / 240 | Wrong species | Abstained | False accepts / 120 unsupported |
| --- | --- | ---: | ---: | ---: | ---: |
| First | Canvas | 147 | 6 | 87 | 3 |
| First | Game | 200 | 4 | 36 | 4 |
| Second | Canvas | 156 | 5 | 79 | 4 |
| Second | Game | 206 | 5 | 29 | 5 |

The game route trades one additional false accept in each sample for substantially fewer rejected animals. Use the game route for now. The original comparison logs on the GPU host are reports/routing.txt and reports/routing-fresh.txt. To check the deployed endpoint, run `python tools/live_read.py` and repeat with `OFFSET=20`. COMPARE=1 adds local SketchNet alternatives against whichever baseline is currently running. It needs the original route to reproduce the original comparison.

After deployment the actual game endpoint returned **205 correct, 5 wrong, 30 abstentions** on the second sample, plus **5 false accepts** on 120 unsupported drawings. This differs by one correct result from the simulated routing comparison. Use the deployed result for the current build. The measured names and latency percentiles are in reports/live-final.txt on the GPU host.
