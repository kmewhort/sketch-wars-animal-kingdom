# Guide drawing credits

The 25 sketches from Ant through Zebra in the expanded field guide come from the [Quick, Draw! Dataset](https://github.com/googlecreativelab/quickdraw-dataset) made available by Google, Inc. under [Creative Commons Attribution 4.0](https://creativecommons.org/licenses/by/4.0/). The dataset contains drawings contributed by players.

The game uses selected training examples. We normalized coordinates, thinned points, retained timing deltas, rescaled the paths and added color and animation. Each entry in [drawings.json](../web/src/drawings.json) records the class, row index in the prepared training data and the modified strokes. The first 24 guide animals and Deer use the game's own vector paths. See [the classifier experiment](experiments/03-animals.md) for model training sources and evaluation.
