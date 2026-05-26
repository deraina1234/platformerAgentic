// Load scene: preloads all assets needed by the game, then transitions to gameplay
class Load extends Phaser.Scene {
    constructor() {
        super('loadScene');
    }

    preload() {
        // Display a simple loading message while assets are being fetched
        const cx = this.cameras.main.centerX;
        const cy = this.cameras.main.centerY;
        const loadingText = this.add.text(cx, cy, 'Loading...', {
            fontSize: '24px',
            color: '#ffffff'
        }).setOrigin(0.5);

        // --- Tilemap ---
        // The level layout defined in Tiled (JSON format)
        this.load.tilemapTiledJSON('platformer-level-1', 'assets/platformer-level-1.tmj');

        // --- Tileset images ---
        // Loaded twice: once as a plain image (for the tilemap renderer) and once
        // as a spritesheet (for spawning individual object sprites from the object layer)
        this.load.image('tilemap_tiles', 'assets/tilemap_packed.png');
        this.load.spritesheet('tilemap_sheet', 'assets/tilemap_packed.png', {
            frameWidth: 18,
            frameHeight: 18
        });

        // --- Player sprite ---
        // A single walk frame from the Kenney character pack (no animation)
        this.load.image('player', 'assets/player_walk1.png');

        // --- Character atlas ---
        // Loaded per DESIGN.md but not currently used for the player sprite
        this.load.atlas('character_atlas', 'assets/tilemap-characters-packed.png', 'assets/tilemap-characters-packed.json');

        // --- Particle multi-atlas ---
        // 5 texture pages with 80 total frames; used for walking dust and coin bursts
        this.load.multiatlas('kenny-particles', 'assets/kenny-particles.json', 'assets');

        // --- Bitmap font ---
        // Used for Win/Lose screen text and HUD
        // Requires both the texture image and the font data (.fnt is an XML format)
        this.load.bitmapFont('rocketSquare', 'assets/KennyRocketSquare_0.png', 'assets/KennyRocketSquare.fnt');

        // --- Lose screen image ---
        this.load.image('youlose', 'assets/youlose.png');

        // --- Audio ---
        // Background music (looping) and one-shot sound effects
        this.load.audio('bg', 'assets/openmindaudio-upbeat-background-music-clear-momentum-short-preview-497394.mp3');
        this.load.audio('sfx_run', 'assets/audiopapkin-running-on-gravel-301880.mp3');
        this.load.audio('sfx_jump', 'assets/bestuploadsever67aryan-jump-sound-531048.mp3');
        this.load.audio('sfx_coin', 'assets/ribhavagrawal-coin-recieved-230517.mp3');
        this.load.audio('sfx_powerup', 'assets/freesound_community-powerup-41954.mp3');
        this.load.audio('sfx_win', 'assets/freesound_community-group_yay_cheer-101509.mp3');
        this.load.audio('sfx_lose', 'assets/mrstokes302-you-lose-sfx-mrstokes302-528744.mp3');
    }

    create() {
        // All assets loaded — immediately transition to the gameplay scene
        this.scene.start('platformerScene');
    }
}
