/**
 * FlappyBirdGameController.js
 * Scene entry point for Flappy Bird.
 *
 * Usage:
 *   cc.director.runScene(new FlappyBirdGameScene());
 *
 * Load order in project.json (jsList):
 *   "src/jsGames/FlappyBird/FlappyBirdSoundEngine.js",
 *   "src/jsGames/FlappyBird/FlappyBirdGameLayer.js",
 *   "src/jsGames/FlappyBird/FlappyBirdGameController.js"
 */

var FlappyBirdGameScene = cc.Scene.extend({
    onEnter: function () {
        this._super();
        var layer = new FlappyBirdGameLayer();
        this.addChild(layer);
    }
});
