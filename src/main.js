// Main entry point: creates the Phaser Game instance with configuration.
// All scenes are registered here — they are loaded in the order
// specified in index.html as plain <script> tags (no module bundler).

const config = {
    parent: 'phaser-game',            // Attach to the <div> in index.html
    type: Phaser.CANVAS,               // Canvas renderer (not WebGL) per DESIGN.md
    width: 1200,
    height: 700,
    pixelArt: true,                    // Crisp pixel scaling, no anti-aliasing
    roundPixels: true,                  // Prevent sub-pixel rendering artifacts
    physics: {
        default: 'arcade',
        arcade: {
            gravity: { y: 2200 },      // World gravity in px/s²
            debug: false               // Set to true to see physics bodies/colliders
        }
    },
    scene: [Load, Platformer, YouWin, YouLose]
};

// Create the game — it attaches itself to the <div id="phaser-game"> in index.html
const game = new Phaser.Game(config);
