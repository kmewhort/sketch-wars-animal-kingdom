# Sketch Wars · Animal Kingdom

Draw an animal on your side of the field, watch it come to life, and send it past your opponent. Choose from 50 species across four habitats. Play solo through 11 Expedition chapters, share a screen for Battle or Duel, or use two phones as controllers.

[Models on Hugging Face](https://huggingface.co/kmewhort/sketch-wars-animal-kingdom) · [Architecture](#architecture) · [Gameplay](#playing) · [Tests](#test) · [Concept](CONCEPT.md) · [Implementation plan](PLAN.md)

## Quick start

Install Node.js 24 and npm. Run these commands from a macOS or Linux terminal.

```sh
git clone https://github.com/kmewhort/sketch-wars-animal-kingdom.git
cd sketch-wars-animal-kingdom
npm ci
HOST=127.0.0.1 npm start
```

Open [the game](http://127.0.0.1:8094/) and select **Expedition → The first sting**. Draw on the left. Pause for a guess, add detail if needed, then tap **Deploy**. The computer draws on the right. **Battle** and **Duel** require a second player.

This starts the bundled game with a basic contour matcher. No Python, model weights or GPU are required. For more reliable guesses, stop the server with Ctrl+C and enable [SketchNet](#recognition-models).

- `npm run dev` runs Vite with hot reload and local matching. Use the Node host for phone rooms and model endpoints.
- `npm run build` type-checks and bundles the game. Open `dist/index.html` directly for offline play.
- `HOST=0.0.0.0 npm start` allows phone connections on a trusted LAN. Open the host's LAN address on the shared display before creating a room so the QR code is reachable. Use `PORT` to override 8094.

## Recognition models

[SketchNet Animals](https://huggingface.co/kmewhort/sketch-wars-animal-kingdom) is available as a PyTorch backbone plus classifier and as a combined ONNX graph. The [download script](tools/models.mjs) uses a pinned release and verifies each SHA-256 checksum. No Hugging Face login is required. It preserves existing files and refuses to overwrite mismatched weights.

### Python reader

From the repository root, use Python 3.11 or 3.12 with a compatible PyTorch build. CPU inference works on its own.

```sh
node tools/models.mjs torch
python3 -m venv .venv
.venv/bin/python -m pip install numpy torch
HOST=127.0.0.1 SKETCH_PYTHON=.venv/bin/python npm start
```

Wait for `SketchNet Animals ready` before opening the game. In another terminal, run `curl http://127.0.0.1:8094/health` and `node tools/check-ant.mjs`. The health response should name SketchNet Animals. An empty paint field is normal. If recognition is empty, check the server terminal for Python import errors or missing weights. Reload the page after the worker is ready.

Set `SKETCH_DEVICE=cuda` for a CUDA-enabled PyTorch installation. The worker reads `sketchnet.pt` from `SKETCH_MODEL` (default `models`) and uses `ANIMAL_HEAD` (default `models/animals.pt`). The optional `node tools/models.mjs legacy` downloads the vocabulary for historical comparisons with `services/read.py`. See [training and evaluation](docs/experiments/03-animals.md) for datasets, limitations and export instructions.

### Browser GPU experiment

Use a browser with hardware WebGPU support. This path runs recognition locally and works independently of the Python reader.

```sh
node tools/models.mjs browser
npm install --prefix reports/browser-runtime --ignore-scripts --no-audit --no-fund onnxruntime-web@1.24.3
HOST=127.0.0.1 npm start
```

Open [localhost](http://127.0.0.1:8094/) and choose **Settings → Try WebGPU**. The first load transfers about 85 MB from the local server. The option lasts for this page session. If hardware acceleration is unavailable, the game keeps the current reader. Browser model files are served only to loopback clients.

### Optional Enchanted painting

Illustrated mode colors sketches in the browser. Enchanted mode uses a separate CUDA worker with [DreamShaper 7](https://huggingface.co/Lykon/dreamshaper-7), [Scribble ControlNet](https://huggingface.co/lllyasviel/control_v11p_sd15_scribble) and [LCM LoRA](https://huggingface.co/latent-consistency/lcm-lora-sdv1-5). These third-party weights load from their upstream repositories on first use. Review each model card before using them. With the Python reader installed and CUDA available, run the following.

```sh
.venv/bin/python -m pip install diffusers transformers accelerate peft pillow safetensors
HOST=127.0.0.1 SKETCH_PYTHON=.venv/bin/python SKETCH_DEVICE=cuda SKETCH_PAINT=1 npm start
```

Wait for `ControlNet ready`, then select **Settings → Enchanted**. The original lines stay visible while the texture loads.

## Architecture

The browser that hosts the match owns the simulation. The Node process serves the page, relays phone input and runs optional inference workers. A match on the shared display can run entirely offline.

```mermaid
flowchart LR
  Phone[Phone controllers] <-->|WebSocket| Host[Node host]
  Host <-->|Room messages| Display[Display browser]
  Display --> Pad[Pen strokes]
  Pad --> Local[Contours or WebGPU]
  Pad -->|POST /read| Host
  Host <--> Reader[SketchNet worker]
  Host -->|Guess| Order[Validated deployment]
  Local --> Order
  AI[Expedition rival] --> Order
  Order --> Sim[30 Hz simulation]
  Sim --> Scene[Canvas renderer]
  Sim --> Replay[Replay log]
  Scene -->|POST /paint| Host
  Host <--> Paint[ControlNet worker]
  Host -->|Texture| Scene
```

- [Input](web/src/pad.ts) collects timed strokes. [Recognition](web/src/animal-reader.ts) can run on WebGPU. Only the top animal can be deployed. A player steers the guess by editing the drawing.
- [Simulation](packages/sim/game.ts) advances combat in fixed ticks. The [roster](packages/sim/content.ts) defines species, counters, habitats and chapters. The [rival](web/src/rival.ts) submits the same orders as players.
- [Rendering](web/src/scene.ts) animates the player's ink and fill independently of the simulation. The [replay viewer](web/src/review.ts) reconstructs a game from timed orders and sketches.
- [Hosting](services/host.mjs) serves the built HTML, WebSocket rooms and HTTP endpoints. It queues newline-delimited JSON requests to [recognition](services/animals.py) and [painting](services/paint.py) processes. Restart the host after rebuilding the bundle.
- [Browser storage](web/src/main.ts) keeps settings, drawings and chapter progress locally. Replays contain drawings. Guest mode skips persistent saves. Server inference sends strokes to the host. The phone relay uses HTTP and WebSockets with room codes and no user accounts. Keep it on a trusted network.

## Playing

- Pick **Battle** for two people on one display. Draw anywhere on your half of the landscape. The guess appears above the sketch. Tap Deploy to shrink the drawing around its feet and start fighting at that spot. The game uses the bottom center of the ink as the ground contact. Drawing closer to the center line shortens the run to the opposite side. Q and P also deploy. Z and M undo the last edit. A player can prepare another drawing while three animals are active. A breach costs one of three lives.
- **Reading the guess.** The number beside the animal is the recognition score. The reader needs 22% with SketchNet or 39% with the offline contour matcher and a playable top guess. A spinner keeps the previous preview visible during edits. Deploy waits for the latest result.
- **Stat bars** show health, attack power and movement speed on shared scales across animals. With scoring enabled, quality equals confidence × (0.6 + 0.4 × detail). It scales health and power. Species, home habitat and optional shape bonuses determine speed.
- **Drawing is the only species control.** If the guess is wrong, add distinctive features, erase, undo or start again. An uncertain or unsupported top prediction keeps the drawing on the field. Use Field guide for tactics and examples. The displayed animal is locked at deployment.
- Pick **Expedition** for solo play. The rival draws its next animal stroke by stroke over an 8–10 second turn, revealing the name and stats near the end. It commits at the first stroke and waits for space if all three slots are occupied. Choose any of the first three chapters. Each first win opens one more chapter. Cleared chapters stay available for replay. **Duel** gives both sides ten seconds to ready a fighter. Win two rounds from centre to breach. Three breaches win.
- **Play with phones** opens a room. Load the display from its LAN address, scan the QR with up to two devices on a network that can reach that address, then start Battle. Keep the display open. Disconnecting pauses the match. The first available seat goes to the next joiner.
- **Settings** includes Ink, Illustrated and Enchanted. Illustrated starts immediately. Enchanted requests one GPU texture on deployment and keeps the player’s own original lines over it. Art lab compares motion, damage and fills. Use the lab’s species menu only to preview samples. It has no path into a live match.
- Results offer playback and a downloadable JSON replay with both players’ sketches. Reopen a replay in Art lab. The field guide keeps the most recent deployed drawing per species and side in this browser. Use Guest session on a shared display. Local guest mode skips saving, but server recognition still sends strokes to the host.

### How a drawing moves

SketchNet identifies the species. The [animation core](web/src/core/animate-core.ts) builds a silhouette from the strokes and selects a movement pattern for that species. For four-legged animals and hoppers, it scans down from 40% of the silhouette height for up to four separate legs below a common belly line. When legs merge, it tries to move the front and back halves of the underside independently. Weighted joint rotations move the ink and colored mesh together. The game runs this in the browser without a Meta animation model.

[Combat](web/src/render/combat.ts) adjusts spacing for the width of each sketch and aligns the fighters' feet. [Strike effects](web/src/render/strikes.ts) aim at the opponent's moving outline. Paws and jaws are drawn extensions, so a front-facing animal or a sketch with an unusually long tail can get a misplaced attack. Run `node tools/combat-preview.mjs --video` with Chrome and FFmpeg installed to inspect six matchups as stills and the first five in `reports/combat.mp4`. Add `--gaits` for a slow-motion preview of the bee turning to sting and spiders stepping in alternating groups of four. For a spider sketched in one continuous stroke, the game approximates its leg positions along the outer edges.

### Field guide and practice

**New** shows all 35 additions to the original 15, including Ant, Crocodile, Dog, Owl and Deer. **Home** lists species with a movement bonus in the current habitat. **My drawings** uses the selected side’s own deployed sketches.

Tap a species to see its move, counters and a practice fight. Change the opponent, terrain or quality sliders, then play or scrub the example. Save a practice replay to revisit in Art lab. These settings cannot affect a live match, recognition, drawings or unlocks. Expedition now includes eleven chapters. Existing saves retain cleared chapters and open the next three unfinished ones.

[Read the ecosystem test results](docs/experiments/02-ecosystem.md).

## Running as a service

The optional [systemd user unit](services/sketch-wars.service) assumes a checkout at `~/sketch-wars-animal-kingdom`. Adjust its working directory if needed. After setup, run `npm run build`, copy `services/gpu.env.example` to `services/gpu.env` and edit the local copy. The [launcher](services/serve.sh) sources this file as shell code. Keep it private. Ensure Node 24 is available to the user service.

```sh
mkdir -p ~/.config/systemd/user
cp services/sketch-wars.service ~/.config/systemd/user/
systemctl --user daemon-reload
systemctl --user enable --now sketch-wars
journalctl --user -u sketch-wars -n 25 --no-pager
```

Restarting closes rooms. Stop the service with `systemctl --user stop sketch-wars` to release GPU memory.

## Test

| Command | Purpose |
| --- | --- |
| `npm test` | Vitest unit and simulation tests, including all ordered matchups in four habitats |
| `npm run balance` | Print the duel matrix by habitat. W, L and T describe the row animal’s result at neutral quality. Writes the measured win graph to reports/counters.json and prints formation results. |
| `npm run e2e` | Build, generate Playwright tests from Gherkin and run on a dedicated loopback host on port 18194 with Google Chrome installed |
| `MODEL_URL=http://127.0.0.1:8094 npm run verify` | Run unit tests, BDD scenarios and the optional live recognition and paint checks |
| `npm run browser` | Additional real-time smoke run against the active server using real model responses. Set URL to change the server. |

The [features](e2e/features) describe conversational Given/When/Then steps. Most browser cases control recognition replies and animation frames to reproduce timing, retries and full matches while exercising real browser input, rendering, storage, and the relay. The cases tagged @models use the separately configured endpoint. They skip without MODEL_URL. [Step definitions](e2e/steps.ts) also exercise browser multi-touch via Chrome DevTools, a captured mouse drag, phone-sized pages and input rejection.

Use `npx playwright show-report reports/bdd` for the HTML report, or inspect `reports/e2e.json`. Failed runs keep screenshots and traces. Use `npx playwright show-trace path/to/trace.zip` to inspect. Re-run a subset with `npx bddgen && npx playwright test -g 'Duel'` after building. Generated tests, reports and experimental images are excluded from Git.

## Provenance

- [Drawing credits](docs/drawings.md) document the source and adaptations of the field guide sketches.
- The bundled fonts include the [Fredoka](web/fonts/fredoka-LICENSE) and [Lilita One](web/fonts/lilita-one-LICENSE) licenses.
- [Training and evaluation](docs/experiments/03-animals.md) covers SketchNet, the animal classifier and WebGPU. The [hash manifest](docs/ported.sha256) records the initial animation and recognition files.

The 50-animal roster, confidence and detail formula, and optional proportion heuristics are a first playable balance pass. Real players, physical displays and phones still need testing. Further work is tracked in PLAN.md.

See [testing notes](docs/testing.md) for how the browser and unit tests work and which hardware checks remain.
