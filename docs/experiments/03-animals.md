# SketchNet Animals and browser inference

## What changed

We kept the causal SketchNet encoder and trained a new two-layer head on its final valid token. Its 51 outputs represent the 50 roster animals and a rejection class. A winning rejection returns an empty result. Only a winning animal at or above 22% can deploy. The displayed softmax score is a model score and may be overconfident. The offline contour matcher still uses 39%.

The new head uses 220,080 training rows including repeated and augmented examples. The development set contains 13,671 rows. We selected the lowest cross-entropy checkpoint on that split. The existing prepared test flags excluded test IDs from head training. We sampled 160 test rows per available [Quick, Draw!](../drawings.md) animal class and 20 per negative class, plus 8 filtered PenGPT test rows. The evaluation measures the new classifier on archived inputs. Prior exposure of the original encoder to all sources has not been audited.

| Test | Result |
| --- | --- |
| Correct animal at the deployment threshold | 6,557 / 7,688 (85.3%) |
| Wrong playable animal | 965 / 7,688 |
| Abstained on an animal | 166 / 7,688 |
| Non-animal accepted | 172 / 5,940 (2.9%) |
| Ant | 153 / 160 |
| Raccoon | 102 / 160 |
| Dog | 92 / 160 |

Bird maps to Eagle, hedgehog to Porcupine, sea turtle to Turtle and rhinoceros to Rhino. Mouse includes ambiguous computer mice in the source data. Mongoose relies on augmented guide strokes and has no independent test cases. Deer has just two generated test cases. The original 24 guides contributed augmentations. The new Quick, Draw! guides were selected for clarity and recognition from the training split, and the Deer illustration was revised after testing. Guide checks verify integration only.

On a separate small raw sample, 20 drawings each of 15 species at offset 120, the old reader returned 184 correct labels and the new one returned 254. The number of wrong accepted labels increased from 18 to 24 as abstentions fell from 98 to 22. Both accepted three of 120 controls. This comparison credits the old reader for correctly naming animals the old game could not deploy. Its candidate list includes the new names. This sample may overlap training and does not estimate performance for new players.

## Reproduce on the GPU host

Use Node 24 and the existing Python environment on the GPU host with the original runtime checkpoint and prepared data. The [training script](../../tools/train_animals.py) reads packed tokens and split flags under `$SKETCH_ROOT/data`. It samples Quick, Draw! and filtered PenGPT data, then adds transformed copies of the original 24 guides. The installed classifier is models/animals.pt. Retraining writes a candidate under reports without replacing it.

```sh
PY=python
"$PY" tools/train_animals.py
ANIMAL_HEAD=reports/animals/head.pt "$PY" tools/export_animals.py
```

The export writes reports/animals/animals.onnx. Run it in a separate working copy for experiments so the serving directory retains the matching browser and Python models. For the shipped head, omit ANIMAL_HEAD. The [public model release](https://huggingface.co/kmewhort/sketch-wars-animal-kingdom) includes the original encoder, trained head and combined ONNX graph. Packed training datasets are separate.

```sh
npm install --prefix reports/browser-runtime --ignore-scripts --no-audit --no-fund onnxruntime-web@1.24.3
npm run build
node tools/check-ant.mjs
node --experimental-strip-types tools/test-webgpu.mjs
```

The last two commands need the game service. The ant test constructs an independent sketch from three ovals, legs and antennae, then checks a partial sketch, a line and a scribble. The GPU check uses headless Chrome with experimental Vulkan flags on the GPU host. We observed an NVIDIA Ampere hardware adapter, 750 GPU queue submissions for 50 guide readings, identical top labels to Python and a maximum absolute score difference below 0.0005. The median warm call took 11.9 ms in that run. This does not measure download, compilation or other devices.

## Playing with WebGPU

Use the [localhost instructions](../../README.md#browser-gpu-experiment). [WebGPU requires a secure context](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/gpu). The browser runs stroke normalization and feature extraction in JavaScript, then the causal transformer and classifier through [ONNX Runtime Web](https://onnxruntime.ai/docs/tutorials/web/ep-webgpu.html). The standard LAN link keeps using the server. The WebGPU experiment was also tested by blocking the recognition endpoint, drawing an ant in the game, and deploying it. Optional Enchanted artwork and phone relay still use the host.
