# AGENTS.md — Platformer Game (Phaser 3)

## Project Overview

A 2D side-scrolling platformer built with **Phaser 3** (Canvas renderer). The player collects coins across a single tilemap level, with a boost pad and a temporary jump power-up. No enemies, no health — the only failure mode is falling off the bottom. Collect 20/21 coins to win. The full game specification lives in `DESIGN.md`.

## Running the Game

- **No build step.** Open `index.html` in a browser (needs a local server — Phaser can't load assets from `file://`).
- **Local server:** `python3 -m http.server` or any static file server from the project root.
- **No npm/package.json.** All dependencies are vendored: Phaser is at `lib/phaser.js`.

## Architecture

### Script Loading Order (index.html)

Scripts are loaded as plain `<script>` tags — **no modules, no bundler**. Order matters:

1. `lib/phaser.js` — Phaser 3 library
2. `src/Scenes/Load.js` — Preload scene
3. `src/Scenes/Platformer.js` — Main gameplay scene
4. `src/Scenes/YouWin.js` — Win screen scene
5. `src/Scenes/YouLose.js` — Lose screen scene
6. `src/main.js` — Phaser game config + scene registration (entry point)

Each scene file is expected to define a class extending `Phaser.Scene` and assign it to a global variable that `main.js` references.

### Scene Flow

```
Load (preload all assets) → Platformer (gameplay) → YouWin | YouLose
                                                       ↳ "Play Again" → Platformer (restart)
```

### Key Phaser Config

- **Renderer:** Canvas (not WebGL)
- **Canvas size:** 1200×700
- **Pixel art mode:** Enabled (`roundPixels: true`, no anti-aliasing)
- **Camera zoom:** 2.0× (visible area = 600×350 game pixels)

## Source Files

All source JS files go in `src/Scenes/` (scene classes) and `src/` (main.js). The directory `src/Scenes/` currently exists but is empty — the scene files haven't been created yet.

## Assets

### Tilemap

- **Level file:** `assets/platformer-level-1.tmj` (Tiled JSON, Tiled v1.12.1)
- **Tileset image:** `assets/tilemap_packed.png` (360×162, 20×9 grid of 18px tiles, 180 tiles)
- **Map size:** 48×25 tiles × 18px = 864×450 world pixels
- **Collision:** Tiles with custom property `collides: true` in Tiled are used via `setCollisionByProperty({collides: true})`

### Important Tilemap Gotchas

- The `.tmj` file references 4 tilesets, but **only `kenny_tilemap_packed` (firstgid=1, tiles 1–180) is loaded by the game code.** The other 3 reference paths outside the project and must be ignored.
- Object layer objects store GID (which includes firstgid offset). When using `createFromObjects`, the `frame` parameter is **1-based index within the spritesheet**: `frame = GID - firstgid`. So a coin (GID 152) uses frame 151.
- Cloud objects may have high-bit flags set in their GID (bit 31 = vertical flip, bit 30 = horizontal flip). Mask these off to get the real tile ID.
- Some clouds have non-standard dimensions (35×27 instead of 18×18) from being resized in Tiled.

### Asset Loading (Load Scene)

The tileset image is loaded **twice** with different keys:
- `tilemap_tiles` — plain image (for the tilemap renderer)
- `tilemap_sheet` — spritesheet with `frameWidth: 18, frameHeight: 18` (for spawning object sprites)

### Audio

All audio in `assets/`. Background music loops; SFX are one-shot. The running sound (`sfx_run`) is a looping gravel track that plays only while the player moves on the ground and stops when movement or ground contact ends. **Both the music and running sound must be explicitly stopped** before transitioning to win/lose screens to prevent audio bleed.

### Particle Atlas

Multi-atlas format: `assets/kenny-particles.json` with 5 texture pages (`kenny-particles-0.png` through `kenny-particles-4.png`). Load with `this.load.multiatlas(...)`. Used frames: `dirt_03.png` (walking dust), `star_01.png` and `star_02.png` (coin collection burst).

### Bitmap Font

`assets/KennyRocketSquare.fnt` + `assets/KennyRocketSquare_0.png` — used for Win/Lose screen text. Key: `rocketSquare`.

### Kenney Packs (Not Directly Loaded)

Several full Kenney asset packs exist in `assets/` subdirectories for reference/extension:
- `kenney_new-platformer-pack-1.1/` — source for tiles/objects/characters
- `kenney_platformer-pack-industrial/` — unused industrial tileset
- `kenney_platformer-characters/` — unused character sprite poses
- `kenney_particle-pack/` — unused (game uses the multi-atlas instead)

The character atlas (`tilemap-characters-packed.json` + `.png`) is preloaded but **not used** for the player sprite — the player uses `assets/player_walk1.png` at scale 0.25.

## Game Constants & State

Per `DESIGN.md`, key gameplay values:

| Constant | Value |
|----------|-------|
| Gravity | 2200 px/s² |
| Player acceleration | 1000 px/s² |
| Player drag | 2200 px/s² |
| Max X velocity | 150 px/s |
| Max Y velocity | 2000 px/s |
| Jump velocity | -550 px/s |
| Boost pad velocity | -663 px/s |
| Jump boost hold acceleration | -2700 px/s² |
| Jump boost hold duration | 300 ms |
| Jump boost duration | 7000 ms |
| Coins to win | 20 (of 21) |
| Player spawn | (30, 40) world px |
| Lose threshold | Y > mapHeight + 50 px |

State is reset via the scene's `init()` method on restart. Guard flags `gameOver` and `gameWon` prevent double-firing of win/lose transitions.

## Design Document

`DESIGN.md` is the authoritative game specification. It covers physics, controls, camera, level layout, object behavior, particle effects, audio, and rendering config in detail. **Consult it before making gameplay changes.** It is the single source of truth for all numeric constants, object behaviors, and visual/audio specifications.
