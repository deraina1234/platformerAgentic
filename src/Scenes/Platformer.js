// Main gameplay scene: handles the platformer level, player movement,
// object interactions, particles, sound, and win/lose conditions.
class Platformer extends Phaser.Scene {
    constructor() {
        super('platformerScene');
    }

    // --- Game constants (set once, never change between restarts) ---
    init() {
        this.ACCELERATION = 1000;
        this.DRAG = 2200;
        this.MAX_X_VEL = 150;
        this.MAX_Y_VEL = 2000;
        this.GRAVITY = 2200;
        this.JUMP_VEL = -550;
        this.BOOST_VEL = -663;
        this.BOOST_HOLD_ACCEL = -2700;
        this.BOOST_HOLD_DURATION = 300;   // ms of sustained jump-key hold
        this.BOOST_DURATION = 7000;       // ms the power-up lasts
        this.COINS_TO_WIN = 20;
        this.PLAYER_SPAWN_X = 30;
        this.PLAYER_SPAWN_Y = 40;
        this.LOSE_BUFFER = 50;            // pixels below map bottom before loss

        // --- Mutable game state (reset on every restart) ---
        this.gameOver = false;
        this.gameWon = false;
        this.collectedCoins = 0;
        this.hasJumpBoost = false;
        this.boostTimeLeft = 0;
        this.isJumping = false;
        this.jumpHoldTime = 0;
        this.paused = false;
    }

    // ========================
    //  CREATE (one-time setup)
    // ========================
    create() {
        this.createMap();
        this.createPlayer();
        this.createObjects();
        this.createCamera();
        this.createParticles();
        this.setupInput();
        this.setupCollisions();
        this.setupAudio();
        this.createHUD();
    }

    // --- Tilemap and tile layers ---
    createMap() {
        // Parse the Tiled JSON tilemap
        this.map = this.add.tilemap('platformer-level-1');

        // Link the tileset image used by the tilemap renderer.
        // The first argument must match the tileset name in Tiled ('kenny_tilemap_packed').
        // The second argument is the Phaser cache key for the plain image.
        this.map.addTilesetImage('kenny_tilemap_packed', 'tilemap_tiles');

        // Render the background tile layer (decorative sky/scenery, no collision)
        this.backgroundLayer = this.map.createLayer('background', 'kenny_tilemap_packed', 0, 0);

        // Render the ground/platform layer and enable collision on tiles
        // that have the custom property "collides: true" in Tiled
        this.groundLayer = this.map.createLayer('Ground-n-Platforms', 'kenny_tilemap_packed', 0, 0);
        this.groundLayer.setCollisionByProperty({ collides: true });

        // Store map pixel dimensions for later use (lose boundary, camera bounds)
        this.mapWidthPx = this.map.widthInPixels;
        this.mapHeightPx = this.map.heightInPixels;

        // Set physics world bounds to the map width and height.
        // The bottom bound is extended far below the map so the player can fall
        // off the level (triggering the lose condition) instead of hitting a wall.
        this.physics.world.setBounds(0, 0, this.mapWidthPx, this.mapHeightPx + 5000);
    }

    // --- Player sprite and physics ---
    createPlayer() {
        this.player = this.physics.add.sprite(
            this.PLAYER_SPAWN_X,
            this.PLAYER_SPAWN_Y,
            'player'
        );

        // Scale down the single walk-frame sprite to ~25% of original size
        this.player.setScale(0.25);

        // Prevent the player from walking off the edges of the world
        this.player.setCollideWorldBounds(true);

        // Cap horizontal and vertical speed to prevent physics exploits
        this.player.setMaxVelocity(this.MAX_X_VEL, this.MAX_Y_VEL);

        // The player should render in front of ground tiles and objects
        this.player.setDepth(10);
    }

    // --- Spawn level objects from the Tiled object layer ---
    createObjects() {
        // Create sprite groups from the "Objects" layer in the Tiled map.
        // frame = GID - firstgid (for firstgid=1, frame = GID - 1).
        // See DESIGN.md for the GID/frame mapping.

        // Coins: GID 152 → frame 151 (gold coin sprite)
        const coinSprites = this.map.createFromObjects('Objects', {
            name: 'coin',
            key: 'tilemap_sheet',
            frame: 151
        });

        // Booster (spring pad): GID 108 → frame 107
        const boosterSprites = this.map.createFromObjects('Objects', {
            name: 'booster',
            key: 'tilemap_sheet',
            frame: 107
        });

        // Jump power-up: GID 68 → frame 67 (star/gem sprite)
        const powerUpSprites = this.map.createFromObjects('Objects', {
            name: 'jumpPowerUp',
            key: 'tilemap_sheet',
            frame: 67
        });

        // Clouds: GID 154 → frame 153 (decorative, no physics)
        const cloudSprites = this.map.createFromObjects('Objects', {
            name: 'cloud',
            key: 'tilemap_sheet',
            frame: 153
        });

        // Wrap sprites in static physics groups so they get bodies for overlap detection
        this.coins = this.physics.add.staticGroup(coinSprites);
        this.booster = this.physics.add.staticGroup(boosterSprites);
        this.jumpPowerUp = this.physics.add.staticGroup(powerUpSprites);

        // Refresh body positions after group creation — this ensures the static
        // physics bodies align with the sprite positions from createFromObjects
        this.coins.refresh();
        this.booster.refresh();
        this.jumpPowerUp.refresh();

        // Clouds are purely decorative — no physics needed, just a regular group
        this.clouds = this.add.group(cloudSprites);

        // Animate clouds: each cloud gently drifts 20px right and back, repeating
        this.clouds.getChildren().forEach((cloud) => {
            cloud.setDepth(2);
            this.tweens.add({
                targets: cloud,
                x: cloud.x + 20,
                duration: 1500,
                yoyo: true,
                repeat: -1,
                ease: 'Sine.easeInOut',
                delay: Math.random() * 1000   // random delay so clouds don't sync
            });
        });

        // Set depth for interactable objects so they render above ground
        this.coins.getChildren().forEach(c => c.setDepth(5));
        this.booster.getChildren().forEach(b => b.setDepth(5));
        this.jumpPowerUp.getChildren().forEach(p => p.setDepth(5));
    }

    // --- Camera: follow player with lerp, deadzone, and 2× zoom ---
    createCamera() {
        this.cameras.main.setBounds(0, 0, this.mapWidthPx, this.mapHeightPx);
        this.cameras.main.startFollow(this.player, false, 0.25, 0.25);
        this.cameras.main.setDeadzone(100, 50);
        this.cameras.main.setZoom(2.0);
    }

    // --- Particle emitters for walking dust and coin collection bursts ---
    createParticles() {
        // Two walking dust emitters: one for each horizontal direction.
        // Phaser 3.60+ EmitterOps don't easily support changing angle ranges
        // after creation, so we use separate emitters with pre-configured angles.

        // Dust when moving left (kicks right, angle centered around 0°)
        this.walkDustRight = this.add.particles(0, 0, 'kenny-particles', {
            frame: 'dirt_03.png',
            angle: { min: -20, max: 20 },
            speed: { min: 30, max: 70 },
            lifespan: 350,
            scale: { start: 0.01, end: 0.03 },
            alpha: { start: 1.0, end: 0.1 },
            emitting: false
        });
        this.walkDustRight.setDepth(8);

        // Dust when moving right (kicks left, angle centered around 180°)
        this.walkDustLeft = this.add.particles(0, 0, 'kenny-particles', {
            frame: 'dirt_03.png',
            angle: { min: 160, max: 200 },
            speed: { min: 30, max: 70 },
            lifespan: 350,
            scale: { start: 0.01, end: 0.03 },
            alpha: { start: 1.0, end: 0.1 },
            emitting: false
        });
        this.walkDustLeft.setDepth(8);

        // Coin collection burst: one-shot star explosion at the coin's position
        this.coinEmitter = this.add.particles(0, 0, 'kenny-particles', {
            frame: ['star_01.png', 'star_02.png'],
            speed: { min: 100, max: 300 },
            lifespan: 300,
            scale: { start: 0.20, end: 0 },
            blendMode: 'ADD',
            quantity: 2,
            emitting: false
        });
        this.coinEmitter.setDepth(15);
    }

    // --- Keyboard input bindings ---
    setupInput() {
        this.cursors = this.input.keyboard.createCursorKeys();
        this.spaceKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
        this.pauseKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.P);
    }

    // --- Physics: collisions and overlaps ---
    setupCollisions() {
        // Player collides with solid ground/platform tiles
        this.physics.add.collider(this.player, this.groundLayer);

        // Overlaps (overlap = no physical blocking, just detection)
        this.physics.add.overlap(this.player, this.coins, this.collectCoin, null, this);
        this.physics.add.overlap(this.player, this.booster, this.hitBooster, null, this);
        this.physics.add.overlap(this.player, this.jumpPowerUp, this.collectPowerUp, null, this);
    }

    // --- Sound objects and background music ---
    setupAudio() {
        // Start looping background music
        this.bgMusic = this.sound.add('bg', { volume: 0.4, loop: true });
        this.bgMusic.play();

        // Running sound (looping gravel footsteps — started/stopped in update)
        this.runSound = this.sound.add('sfx_run', { volume: 0.5, loop: true });
    }

    // --- HUD: coin counter fixed to the camera ---
    createHUD() {
        this.coinText = this.add.bitmapText(10, 10, 'rocketSquare',
            'Coins: 0/' + this.COINS_TO_WIN, 16);
        this.coinText.setScrollFactor(0);   // stays fixed on screen
        this.coinText.setDepth(100);
    }

    // ========================
    //  UPDATE (called every frame)
    // ========================
    update(time, delta) {
        // Freeze everything if the game is paused, won, or lost
        if (this.paused || this.gameOver || this.gameWon) return;

        this.handlePause();
        this.handleMovement();
        this.handleJumping(delta);
        this.updateBoostTimer(delta);
        this.handleRunningSound();
        this.updateWalkingParticles();
        this.checkWinLose();
    }

    // --- Pause: P key freezes the game with no unpause mechanism ---
    handlePause() {
        if (Phaser.Input.Keyboard.JustDown(this.pauseKey)) {
            this.paused = true;
            this.physics.pause();
        }
    }

    // --- Horizontal movement with acceleration and drag ---
    handleMovement() {
        const onGround = this.player.body.blocked.down;

        if (this.cursors.left.isDown) {
            this.player.setAccelerationX(-this.ACCELERATION);
            this.player.setFlip(true, false);   // face left
        } else if (this.cursors.right.isDown) {
            this.player.setAccelerationX(this.ACCELERATION);
            this.player.setFlip(false, false);   // face right
        } else {
            // No direction key: stop accelerating and let drag slow the player down
            this.player.setAccelerationX(0);
            this.player.setDragX(this.DRAG);
        }
    }

    // --- Jumping: normal impulse + variable-height boost jump ---
    handleJumping(delta) {
        const onGround = this.player.body.blocked.down;
        const jumpJustPressed = Phaser.Input.Keyboard.JustDown(this.cursors.up)
            || Phaser.Input.Keyboard.JustDown(this.spaceKey);
        const jumpHeld = this.cursors.up.isDown || this.spaceKey.isDown;

        // --- Initial jump impulse (only on the press frame, must be grounded) ---
        if (jumpJustPressed && onGround) {
            this.player.setVelocityY(this.JUMP_VEL);
            this.isJumping = true;
            this.jumpHoldTime = 0;
            this.sound.play('sfx_jump');
        }

        // --- Boost jump: hold acceleration for variable height ---
        if (this.isJumping && this.hasJumpBoost && jumpHeld) {
            const movingUp = this.player.body.velocity.y < 0;

            if (movingUp && this.jumpHoldTime < this.BOOST_HOLD_DURATION) {
                // Apply sustained upward acceleration while holding jump
                this.player.setAccelerationY(this.BOOST_HOLD_ACCEL);
                this.jumpHoldTime += delta;
            } else {
                // Player reached apex or held too long — cut acceleration
                this.player.setAccelerationY(0);
                this.isJumping = false;
            }
        }

        // --- End boost jump if the player releases the key or lands ---
        if (this.isJumping && (!jumpHeld || onGround)) {
            this.player.setAccelerationY(0);
            this.isJumping = false;
        }

        // Reset isJumping when the player lands (allows jumping again)
        if (onGround && !this.isJumping) {
            this.isJumping = false;
        }
    }

    // --- Countdown the jump boost power-up timer ---
    updateBoostTimer(delta) {
        if (this.hasJumpBoost) {
            this.boostTimeLeft -= delta;

            // Boost expired — revert to normal jumping
            if (this.boostTimeLeft <= 0) {
                this.hasJumpBoost = false;
                this.boostTimeLeft = 0;
                this.player.setAccelerationY(0);
            }
        }
    }

    // --- Manage the looping running/gravel sound effect ---
    handleRunningSound() {
        const onGround = this.player.body.blocked.down;
        const moving = Math.abs(this.player.body.velocity.x) > 10;

        if (moving && onGround) {
            // Start the running sound only if it isn't already playing
            if (!this.runSound.isPlaying) {
                this.runSound.play();
            }
        } else {
            // Stop the running sound when the player stops or leaves the ground
            if (this.runSound.isPlaying) {
                this.runSound.stop();
            }
        }
    }

    // --- Position and emit walking dust particles ---
    updateWalkingParticles() {
        const onGround = this.player.body.blocked.down;
        const moving = Math.abs(this.player.body.velocity.x) > 10;

        if (moving && onGround) {
            // Offset to the player's trailing foot based on facing direction
            const facingLeft = this.player.flipX;
            const offsetX = facingLeft
                ? (this.player.displayWidth / 2 - 10)
                : (-this.player.displayWidth / 2 + 10);
            const offsetY = this.player.displayHeight / 2 - 5;

            const footX = this.player.x + offsetX;
            const footY = this.player.y + offsetY;

            // Select which dust emitter to use based on movement direction
            // walkDustRight: particles fly rightward (used when moving left)
            // walkDustLeft: particles fly leftward (used when moving right)
            const activeEmitter = facingLeft ? this.walkDustRight : this.walkDustLeft;
            const inactiveEmitter = facingLeft ? this.walkDustLeft : this.walkDustRight;

            activeEmitter.setPosition(footX, footY);
            activeEmitter.emitting = true;
            inactiveEmitter.emitting = false;
        } else {
            // Not moving or not on ground — stop both dust emitters
            this.walkDustRight.emitting = false;
            this.walkDustLeft.emitting = false;
        }
    }

    // --- Check win and lose conditions each frame ---
    checkWinLose() {
        // Win: collected enough coins
        if (this.collectedCoins >= this.COINS_TO_WIN && !this.gameWon) {
            this.winGame();
        }

        // Lose: fell off the bottom of the map (with a small buffer)
        if (this.player.y > this.mapHeightPx + this.LOSE_BUFFER && !this.gameOver) {
            this.loseGame();
        }
    }

    // ========================
    //  OVERLAP HANDLERS
    // ========================

    // --- Coin collection: destroy the coin, play effects, check win ---
    collectCoin(player, coin) {
        // Save position before destroying (destroy clears sprite properties)
        const coinX = coin.x;
        const coinY = coin.y;

        // Remove the coin from the scene
        coin.destroy();

        // Increment counter and update HUD
        this.collectedCoins++;
        this.coinText.setText('Coins: ' + this.collectedCoins + '/' + this.COINS_TO_WIN);

        // Burst of star particles at the coin's last position
        this.coinEmitter.explode(12, coinX, coinY);

        // Coin collection sound
        this.sound.play('sfx_coin');
    }

    // --- Boost pad: launch the player upward when standing/falling on it ---
    hitBooster(player, booster) {
        // Only trigger if the player is falling or standing (not already rising)
        if (player.body.velocity.y >= 0) {
            player.setVelocityY(this.BOOST_VEL);
        }
        // The booster is reusable — it stays in the level
    }

    // --- Jump power-up: grant temporary variable-height jumping ---
    collectPowerUp(player, powerUp) {
        // Consume the power-up (it's gone permanently for this play session)
        powerUp.destroy();

        // Activate the jump boost
        this.hasJumpBoost = true;
        this.boostTimeLeft = this.BOOST_DURATION;

        // Power-up collection sound
        this.sound.play('sfx_powerup');
    }

    // ========================
    //  WIN / LOSE TRANSITIONS
    // ========================

    // --- Win: stop audio, play win sound, switch to YouWin scene ---
    winGame() {
        this.gameWon = true;
        this.stopAllAudio();
        this.sound.play('sfx_win');
        this.time.delayedCall(500, () => {
            this.scene.start('youWinScene');
        });
    }

    // --- Lose: stop audio, play lose sound, switch to YouLose scene ---
    loseGame() {
        this.gameOver = true;
        this.stopAllAudio();
        this.sound.play('sfx_lose');
        this.time.delayedCall(500, () => {
            this.scene.start('youLoseScene');
        });
    }

    // --- Stop both background music and running sound to prevent audio bleed ---
    stopAllAudio() {
        if (this.bgMusic && this.bgMusic.isPlaying) {
            this.bgMusic.stop();
        }
        if (this.runSound && this.runSound.isPlaying) {
            this.runSound.stop();
        }
    }
}
