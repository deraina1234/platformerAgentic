// Win screen: displayed when the player collects enough coins to win.
// Shows a congratulatory message and a "Play Again" button.
class YouWin extends Phaser.Scene {
    constructor() {
        super('youWinScene');
    }

    create() {
        // Solid black background filling the entire screen
        this.add.rectangle(0, 0, this.cameras.main.width, this.cameras.main.height, 0x000000)
            .setOrigin(0, 0);

        // "YOU WIN!!!" text centered horizontally at y=150, font size 40
        this.add.bitmapText(
            this.cameras.main.width / 2,
            150,
            'rocketSquare',
            'YOU WIN!!!',
            40
        ).setOrigin(0.5);

        // "Play Again" button centered at y=400, font size 28
        // Clicking it restarts the Platformer scene from scratch
        const playAgain = this.add.bitmapText(
            this.cameras.main.width / 2,
            400,
            'rocketSquare',
            'Play Again',
            28
        ).setOrigin(0.5).setInteractive();

        // Hover and click feedback for the button
        playAgain.on('pointerover', () => playAgain.setTint(0xffff00));
        playAgain.on('pointerout', () => playAgain.clearTint());
        playAgain.on('pointerdown', () => {
            this.scene.start('platformerScene');
        });
    }
}
