# Game Design Document: Platformer

## Game Concept

A 2D side-scrolling platformer where the player navigates a single level, collecting coins while traversing platforms, boost pads, and collecting a temporary jump power-up. The player must collect 20 out of 21 available coins to win. Falling off the bottom of the map results in a loss. There are no enemies, no health system, and no score beyond the coin count.

---

## Game Screens & Flow

### Screen Sequence

```
Loading Screen → Gameplay → Win Screen / Lose Screen
                                ↳ "Play Again" → Gameplay (restart)
```

### Loading Screen

- Blank screen (no progress indicator).
- Preloads all assets, then immediately transitions to Gameplay.

### Gameplay Screen

- The main playable level. See "Gameplay" section below.

### Win Screen

- Solid black rectangle filling the screen.
- Bitmap text "YOU WIN!!!" centered horizontally, at y=150, font size 40, using the "rocketSquare" bitmap font.
- Clickable "Play Again" button centered at y=400, font size 28, that restarts the Gameplay screen from scratch.

### Lose Screen

- Solid black rectangle filling the screen.
- A "youlose.png" image centered on screen (origin 0.5, 0.5).
- Bitmap text "YOU LOSE" centered horizontally, at y=150, font size 40, using the "rocketSquare" bitmap font.
- Clickable "Play Again" button centered at y=400, font size 28, that restarts the Gameplay screen from scratch.

---

## Player Avatar

### Visual Representation

- Single static image: `player_walk1.png` (a walk frame from the Kenney platformer characters pack).
- Scaled to 0.25 of original size (so the effective display size is roughly 6×6 pixels at the source, rendered at ~12×12 after the 2× camera zoom).
- No walk, jump, idle, or hurt animations — the player is always displayed as this single static frame.
- The sprite flips horizontally to face the direction of movement.

### Spawn Position

- (30, 40) in world pixel coordinates (near the top-left of the level).

---

## Physics & Movement

The game uses arcade-style physics with a fixed gravity and acceleration-based movement.

### Gravity

| Axis | Value (px/s²) |
|------|---------------|
| X | 0 |
| Y | 2200 |

### Horizontal Movement

| Property | Value | Notes |
|----------|-------|-------|
| Acceleration | 1000 px/s² | Applied when left/right key is held |
| Drag | 2200 px/s² | Applied when no direction key is held (deceleration) |
| Max X Velocity | 150 px/s | Hard cap on horizontal speed |
| Max Y Velocity | 2000 px/s | Hard cap on vertical speed (prevents infinite falling) |

When the left key is held, the player accelerates left at 1000 px/s². When the right key is held, the player accelerates right at 1000 px/s². When no horizontal key is held, acceleration is set to 0 and drag of 2200 px/s² decelerates the player to a stop. The player sprite flips to face the direction of movement.

### Jumping (Normal)

| Property | Value | Notes |
|----------|-------|-------|
| Jump Velocity | -550 px/s | Instant upward velocity applied on jump |
| Requirement | Player must be on the ground | Checked via `body.blocked.down` |
| Trigger | Press (not hold) of Up Arrow or Space | Only fires on the initial key-down frame |

Jumping is a single-impulse system: pressing jump applies an instant upward velocity of -550 px/s. Holding the key does nothing extra without the power-up (see below). The player cannot jump while airborne.

### Jumping (With Jump Boost Power-Up)

When the player has the active jump boost power-up, holding the jump key after the initial impulse applies a continuous upward acceleration, allowing the player to reach much greater heights:

| Property | Value | Notes |
|----------|-------|-------|
| Jump Hold Acceleration | -2700 px/s² | Applied while ascending and holding jump during boost |
| Max Hold Duration | 300 ms | After this, acceleration stops and the player falls |
| Boost Duration | 7000 ms (7 seconds) | How long the power-up lasts after collection |

The variable-height jump works as follows:
1. Player initiates a normal jump (velocity -550 px/s).
2. If the jump boost is active AND the player continues holding the jump key AND the player is still moving upward (velocity.y < 0), an upward acceleration of -2700 px/s² is applied.
3. This continues for up to 300ms of hold time. After 300ms, the acceleration is removed and the player falls normally.
4. Releasing the jump key at any point, or the player's vertical velocity reaching zero (apex of jump), immediately ends the boost acceleration and the player enters a normal fall.
5. The 7-second boost timer is independent — it counts down regardless of whether the player is currently jumping. When it expires, the boost is lost and normal jumping resumes.

### World Bounds

- The player collides with the world boundaries (`setCollideWorldBounds(true)`).
- The camera is bounded to the map dimensions (864×450 pixels before zoom).

---

## Controls

| Input | Action |
|-------|--------|
| Left Arrow | Move left |
| Right Arrow | Move right |
| Up Arrow | Jump (initial press only) |
| Space | Jump (initial press only; can also be held for boost jump) |
| P | Pause the game (no unpause mechanism — the scene freezes) |

Space was added as an alternative to Up Arrow for jumping because it's more comfortable to hold while pressing arrow keys with the other hand.

---

## Camera

| Property | Value |
|----------|-------|
| Follow Target | Player sprite |
| Follow Lerp | 0.25 (X), 0.25 (Y) |
| Deadzone | 100px wide × 50px tall |
| Zoom | 2.0× |
| Bounds | (0, 0) to (mapWidth, mapHeight) in world pixels |

The camera smoothly follows the player with a moderate lerp and a rectangular deadzone. The 2× zoom means the visible area is 600×350 game pixels (the 1200×700 canvas divided by 2), showing roughly 33×19 tiles at a time.

---

## Level Layout

### Tilemap

- **File**: `assets/platformer-level-1.tmj` (Tiled JSON format, Tiled version 1.12.1)
- **Map size**: 48 tiles wide × 25 tiles tall
- **Tile size**: 18×18 pixels
- **Map pixel size**: 864×450 pixels
- **Orientation**: Orthogonal
- **Render order**: Right-down

### Tileset

- **Tileset name in Tiled**: `kenny_tilemap_packed`
- **Source image**: `assets/tilemap_packed.png` (360×162 pixels, 20 columns, 180 total tiles)
- **Tile size**: 18×18 pixels
- **First global ID (GID)**: 1

**Important**: The .tmj file references four additional tilesets (`platformIndustrial_012`, `platformIndustrial_sheet@2`, `platformIndustrial_sheet`) with `firstgid` values 181, 230, 4854, and 20230. These reference images at paths outside this project (`../../PlatformerGame/assets/...`) and are **not used** by the game code. Only tiles from the `kenny_tilemap_packed` tileset (GIDs 1–180) are loaded and rendered.

### Tile Layers

#### Background Layer

- **Layer name**: `background`
- **Purpose**: Decorative background tiles (sky, distant scenery). No collision.
- **Tile IDs used**: Primarily tile 74 (a sky/empty tile) with some tiles 10, 39, 49, 50, 51, 48.

#### Ground-n-Platforms Layer

- **Layer name**: `Ground-n-Platforms`
- **Purpose**: All solid terrain that the player can stand on and collide with.
- **Collision**: Tiles with the custom property `collides: true` are collidable. This is applied via `setCollisionByProperty({collides: true})`.

**Colliding tile IDs** (0-based, add 1 for GID): 0, 1, 2, 3, 4, 5, 6, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 32, 37, 38, 39, 40, 41, 42, 43, 47, 48, 49, 50, 52, 57, 58, 59, 60, 61, 62, 63, 72, 77, 78, 79, 80, 81, 82, 83, 90, 91, 92, 95, 100, 101, 102, 103, 107, 115, 120, 121, 122, 123, 132, 133, 134, 135, 140, 141, 142, 143, 153

These include ground tiles, platform tiles, brick tiles, and some decorative solid tiles. There are 69 colliding tile types in total.

**Water tile IDs** (0-based): 33, 53, 73 — These have a `water: true` property but no collision. The game code does not currently handle water in any special way (no swimming, no death on contact). The property exists in the tileset but is not checked by the game.

### Object Layer

- **Layer name**: `Objects`
- **Type**: Object group (point/sprite objects placed in Tiled)

#### Object Types

| Object Name | Tiled GID | Sprite Frame (1-based) | Count | Physics | Behavior |
|-------------|-----------|----------------------|-------|---------|----------|
| `coin` | 152 | 151 | 21 | Static body | Collectible; overlaps with player |
| `booster` | 108 | 107 | 1 | Static body | Boost pad; overlaps with player |
| `jumpPowerUp` | 68 | 67 | 1 | Static body | Collectible; overlaps with player |
| `cloud` | 154 (also 2147483802, 2147483803) | 153 (varies) | 8 | None | Decorative only; no collision |

**Note on GID values**: In Tiled, objects store their GID (which includes the tileset's firstgid offset). The `createFromObjects` call uses `frame` which is the 1-based index within the spritesheet. For `kenny_tilemap_packed` (firstgid=1), frame = GID - 1. So a coin with GID 152 uses frame 151.

**Note on cloud GIDs**: Some clouds have GIDs with the high bit set (2147483802, 2147483803). In Tiled, bit 31 indicates vertical flip and bit 30 indicates horizontal flip. After masking off these flags, the actual tile IDs are 154 and 155. Some clouds also have non-standard dimensions (35×27 instead of 18×18) due to being placed as resized objects in Tiled.

### Level Description

The level is a left-to-right platformer. The player starts near the top-left corner and must traverse platforms to collect coins scattered throughout the level. The layout features:

- A starting area with small platforms leading right.
- A central section with raised ground platforms and brick structures.
- A right section with a large open area of sky/background tiles containing floating clouds.
- Ground-level paths at the bottom with alternating solid platforms and gaps.
- Water tiles (non-colliding, purely decorative) near the bottom-right.
- One boost pad in the lower-right area to launch the player upward.
- One jump power-up in the mid-right area to enable variable-height jumping.
- 21 coins distributed across platforms at various heights (the player needs 20 to win).

---

## Game Objects

### Coin

- **Visual**: Tilemap spritesheet frame 151 (a gold coin sprite from the Kenney tileset).
- **Physics**: Static body (does not move; overlaps rather than collides).
- **Collision**: Overlap with player. When the player touches a coin, the coin is immediately destroyed.
- **Effect on collection**:
  - Coin counter increments by 1.
  - Star particle burst at the coin's position (see "Visual Effects").
  - Coin collection sound plays.
  - If the total collected reaches 20 (COINS_TO_WIN), the player wins.
- **Total in level**: 21 coins (player needs 20 to win; 1 coin can be missed).
- **No animation**: Coins are static sprites — no bobbing, spinning, or floating.

### Booster (Boost Pad)

- **Visual**: Tilemap spritesheet frame 107 (a spring/launch pad sprite from the Kenney tileset).
- **Physics**: Static body (does not move; overlaps with player).
- **Collision**: Overlap with player. When the player overlaps the booster **and** the player's vertical velocity is ≥ 0 (falling or standing), the player's vertical velocity is set to -663 px/s (BOOST_VELOCITY). This is an instant velocity replacement, not additive.
- **Repeat behavior**: The boost can fire repeatedly — if the player falls back onto the booster while still overlapping it, the boost fires again. There is no cooldown.
- **The booster is not consumed**: It remains in the level after use and can be triggered multiple times.

### Jump Power-Up

- **Visual**: Tilemap spritesheet frame 67 (a star/gem sprite from the Kenney tileset).
- **Physics**: Static body (overlaps with player).
- **Collision**: Overlap with player. When the player touches the power-up, it is immediately destroyed.
- **Effect on collection**:
  - `hasJumpBoost` is set to true.
  - A 7-second timer (7000ms) begins counting down.
  - Power-up collection sound plays.
- **Effect while active**: See "Jumping (With Jump Boost Power-Up)" above.
- **Effect on expiry**: After 7000ms, `hasJumpBoost` is set to false. Any ongoing boost jump acceleration is immediately cut, and future jumps revert to the normal single-impulse behavior.
- **Single instance**: There is only one jump power-up in the level. Once collected and the duration expires, it is gone permanently for that play session.
- **No visual feedback**: The player has no visible indication that the power-up is active or about to expire.

### Cloud

- **Visual**: Tilemap spritesheet frame 153 (a cloud sprite from the Kenney tileset). Some clouds use flipped/variant frames.
- **Physics**: None — clouds have no physics body and the player falls through them.
- **Behavior**: Decorative animation only. Each cloud tweens horizontally +20 pixels to the right and back over 1500ms, repeating infinitely, with a Sine.inOut easing. Each cloud has a random delay of 0–1000ms before starting, so clouds don't move in perfect synchronization.
- **No collision**: The player cannot stand on or interact with clouds.

---

## Win & Lose Conditions

### Win Condition

- The player collects 20 or more coins (out of 21 available).
- On winning:
  1. Background music stops.
  2. Running sound stops (if playing).
  3. Win sound effect plays.
  4. The game transitions to the Win Screen.

### Lose Condition

- The player's Y position exceeds the map height in pixels plus a 50-pixel buffer (i.e., the player falls off the bottom of the level).
- The +50 buffer prevents edge cases where the exact boundary check might be missed.
- On losing:
  1. Background music stops.
  2. Running sound stops (if playing).
  3. Lose sound effect plays.
  4. The game transitions to the Lose Screen.

### No Other Failure Modes

There are no enemies, no hazards (spikes, lava), no health system, and no timer. The only way to lose is falling off the bottom of the map.

---

## Visual Effects

All particles use the `kenny-particles` multi-atlas (5 texture pages, 80 total frames). The particle atlas files are:
- `assets/kenny-particles.json` (atlas definition)
- `assets/kenny-particles-0.png` through `assets/kenny-particles-4.png` (texture pages)

### Walking Particles

- **Particle frame**: `dirt_03.png` (a small dirt/speck sprite)
- **Trigger**: Emitted continuously while the player is moving horizontally AND on the ground.
- **Stop**: Particles stop when the player stops moving or leaves the ground.
- **Emitter follows**: The player's feet — offset to the trailing foot based on direction. Left movement: offset (displayWidth/2 - 10, displayHeight/2 - 5). Right movement: offset (-displayWidth/2 + 10, displayHeight/2 - 5).
- **Particle speed**: 50 px/s in the direction opposite to movement (kicked backward from the foot).
- **Scale**: Start 0.01, end 0.03 (grows slightly as it fades).
- **Lifespan**: 350ms.
- **Alpha**: Start 1.0, end 0.1.
- **Blend mode**: Normal (no ADD blending).

### Coin Collection Particles

- **Particle frames**: `star_01.png` and `star_02.png` (randomly selected star sprites)
- **Trigger**: One-shot burst of 12 particles at the coin's position when collected.
- **Emit mode**: Manual (`emitting: false`, triggered via `emitParticleAt(x, y, 12)`).
- **Speed**: Random between 100 and 300 px/s.
- **Scale**: Start 0.20, end 0 (shrinks to nothing).
- **Lifespan**: 300ms.
- **Blend mode**: ADD (glowing/bright effect).
- **Quantity per emit**: 2 (but `emitParticleAt` is called with a count of 12, overriding this).

---

## Sound & Music

All audio files are in `assets/`.

| Sound Key | File | Type | Volume | Loop | Trigger |
|-----------|------|------|--------|------|---------|
| `bg` | openmindaudio-upbeat-background-music-clear-momentum-short-preview-497394.mp3 | Music | 0.4 | Yes | Plays continuously from level start until win or loss |
| `sfx_run` | audiopapkin-running-on-gravel-301880.mp3 | SFX | 0.5 | Yes | Plays while moving on ground; stops when movement or ground contact ends |
| `sfx_jump` | bestuploadsever67aryan-jump-sound-531048.mp3 | SFX | Default | No | Plays once on initial jump key press |
| `sfx_coin` | ribhavagrawal-coin-recieved-230517.mp3 | SFX | Default | No | Plays once on each coin collection |
| `sfx_powerup` | freesound_community-powerup-41954.mp3 | SFX | Default | No | Plays once on jump power-up collection |
| `sfx_win` | freesound_community-group_yay_cheer-101509.mp3 | SFX | Default | No | Plays once on win condition |
| `sfx_lose` | mrstokes302-you-lose-sfx-mrstokes302-528744.mp3 | SFX | Default | No | Plays once on lose condition |

### Running Sound Behavior

The running sound is a looping gravel-footstep track. It starts when the player is both moving horizontally and touching the ground. It stops when the player stops moving or leaves the ground. The `isPlaying` check prevents stacking multiple play() calls on the same sound object.

### Music on Scene Transition

Both the win and lose transitions explicitly stop the background music and the running sound before starting the end screen. This prevents audio from bleeding across scenes.

---

## Art Assets

### Tileset Image

- **File**: `assets/tilemap_packed.png`
- **Size**: 360×162 pixels
- **Layout**: 20 columns × 9 rows of 18×18 tiles (180 tiles total)
- **Usage**: Loaded twice — once as a plain image (`tilemap_tiles` key) for the tilemap renderer, and once as a spritesheet (`tilemap_sheet` key, frameWidth=18, frameHeight=18) for spawning individual object sprites from the object layer.

### Character Atlas

- **Atlas file**: `assets/tilemap-characters-packed.json`
- **Image file**: `assets/tilemap-characters-packed.png` (122×119 pixels)
- **Frame size**: 24×24 source size (trimmed in atlas)
- **Frames**: 27 frames (tile_0000.png through tile_0026.png)
- **Usage**: Loaded in the preload scene but **not currently used** for the player character. The player uses a standalone image instead.

### Player Image

- **File**: `assets/player_walk1.png`
- **Usage**: The player sprite. Displayed at scale 0.25. A single walk frame — no animation.

### Particle Atlas

- **Atlas file**: `assets/kenny-particles.json` (multi-atlas format, 5 texture pages)
- **Image files**: `assets/kenny-particles-0.png` through `assets/kenny-particles-4.png`
- **Total frames**: 80 (16 per page)
- **Used frames**: `dirt_03.png` (walking), `star_01.png` and `star_02.png` (coin collection)

### Bitmap Font

- **Image**: `assets/KennyRocketSquare_0.png`
- **Font definition**: `assets/KennyRocketSquare.fnt`
- **Usage**: Used on the Win and Lose screens for the title text and "Play Again" button.

### Lose Screen Image

- **File**: `assets/youlose.png`
- **Usage**: Displayed centered on the Lose Screen behind the "YOU LOSE" text.

### Kenney Asset Packs

The project includes several full Kenney asset packs in `assets/` subdirectories:
- `assets/kenney_new-platformer-pack-1.1/` — The source for the tilemap tiles, objects, characters, and backgrounds (spritesheets, vector SVGs, and PNG sprites).
- `assets/kenney_platformer-pack-industrial/` — An industrial-themed tileset (not used by the current level).
- `assets/kenney_platformer-characters/` — Full character sprite packs with poses (Player, Adventurer, Female, Soldier, Zombie). Not currently used by the game.
- `assets/kenney_particle-pack/` — The full particle sprite pack. The game only uses 3 of the 80 available particle sprites.

---

## Game State

The following state is initialized when the Gameplay screen starts (or restarts):

| State Variable | Initial Value | Purpose |
|----------------|---------------|---------|
| `gameOver` | `false` | Prevents loseGame() from firing twice |
| `gameWon` | `false` | Prevents win transition from firing twice |
| `collectedCoins` | `0` | Running count of coins collected |
| `hasJumpBoost` | `false` | Whether the jump power-up is currently active |
| `boostTimeLeft` | `0` | Remaining time (ms) on the jump power-up |
| `isJumping` | `false` | Whether the player is in the active phase of a jump |
| `jumpHoldTime` | `0` | How long (ms) the jump key has been held during a boost jump |

All state is reset on "Play Again" — the Gameplay scene's `init()` method re-runs when the scene starts.

---

## Rendering Configuration

| Property | Value |
|----------|-------|
| Canvas size | 1200×700 pixels |
| Renderer | Canvas (not WebGL) |
| Pixel art mode | Enabled (crisp pixel scaling, no anti-aliasing) |
| Camera zoom | 2.0× |

The pixel art rendering mode ensures that the 18×18 pixel tiles and small character sprites are displayed with crisp edges rather than interpolated blur when the 2× zoom is applied.
