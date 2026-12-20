---
language: en
tags:
- sketch-recognition
- onnx
- pytorch
- webgpu
---
# Sketch Wars Animal Kingdom

Stroke recognition for [Sketch Wars](https://github.com/kmewhort/sketch-wars-animal-kingdom). The model reads an ordered sequence of pen strokes and returns one of 50 animal classes or abstains. It can classify a partial sketch. Supply points with x, y and a timestamp in milliseconds, grouped by pen stroke. Raster images are unsupported.

## Files

| File | Use |
| --- | --- |
| sketchnet.pt | Frozen SketchNet backbone and configuration for PyTorch |
| animals.pt | Two-layer classifier and ordered animal names |
| animals.onnx | Combined encoder and classifier for browser inference, opset 17 |
| labels.json | Output order with the rejection class last |
| vocab.npz | Vocabulary for the legacy open-vocabulary comparison reader only |
| SHA256SUMS | File checksums |

Follow the [game setup](https://github.com/kmewhort/sketch-wars-animal-kingdom#recognition-models) for a local server or WebGPU. The Python reader uses [services/animals.py](https://github.com/kmewhort/sketch-wars-animal-kingdom/blob/main/services/animals.py). The browser [preprocessor](https://github.com/kmewhort/sketch-wars-animal-kingdom/blob/main/web/src/animal-reader.ts) prepares float32 inputs `features` of shape [250, 8] and `last` of shape [1, 250] selecting the last valid token. The output `scores` contains 51 softmax probabilities. The game accepts only a winning animal at 22% or higher.

## Training and limitations

The animal head was trained on frozen SketchNet features using Quick, Draw!, filtered PenGPT examples and augmented game sketches. On archived inputs it correctly identified 6,557 of 7,688 animals at the deployment threshold and accepted 172 of 5,940 non-animal sketches. These are development results. Encoder exposure to the data has not been audited. Mongoose has no independent test cases and Deer has very limited coverage. Scores can be overconfident. See [evaluation and provenance](https://github.com/kmewhort/sketch-wars-animal-kingdom/blob/main/docs/experiments/03-animals.md) and [drawing credits](https://github.com/kmewhort/sketch-wars-animal-kingdom/blob/main/docs/drawings.md).
