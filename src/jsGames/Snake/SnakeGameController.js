/**
 * SnakeGameController.js
 * Scene entry point for Snake.
 *
 * Usage:
 *   cc.director.runScene(new SnakeGameScene());
 *
 * Load order in project.json (jsList):
 *   "src/jsGames/Snake/SnakeSoundEngine.js",
 *   "src/jsGames/Snake/SnakeGameLayer.js",
 *   "src/jsGames/Snake/SnakeGameController.js"
 */

var SnakeGameScene = cc.Scene.extend({
    onEnter: function () {
        this._super();
        var layer = new SnakeGameLayer();
        layer.init();
        this.addChild(layer);
    }
});
