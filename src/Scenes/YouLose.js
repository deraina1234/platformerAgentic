// Lose screen: displayed when the player falls off the bottom of the map.
// Shows a "YOU LOSE" image and message, plus a "Play Again" button.
class YouLose extends Phaser.Scene {
    constructor() {
        super('youLoseScene');
    }

    create() {
        // Solid black background filling the entire screen
        this.add.rectangle(0, 0, this.cameras.main.width, this.cameras.main.height, 0x000000)
            .setOrigin(0, 0);

        // "youlose.png" image centered on screen
        this.add.image(
            this.cameras.main.width / 2,
            this.cameras.main.height / 2,
            'youlose'
        ).setOrigin(0.5, 0.5);

        // "YOU LOSE" text centered horizontally at y=150, font size 40
        this.add.bitmapText(
            this.cameras.main.width / 2,
            150,
            'rocketSquare',
            'YOU LOSE',
            40
        ).setOrigin(0.5);

        // "Play Again" button centered at y=400, font size 28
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
