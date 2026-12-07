/**
 * TetrisGameController.js
 * Scene entry point for the Tetris game.
 *
 * Usage (from GUIs.js or anywhere in the project):
 *
 *   cc.view.setDesignResolutionSize(800, 500, cc.ResolutionPolicy.SHOW_ALL);
 *   cc.director.runScene(new TetrisGameScene());
 *
 * File load order in project.json (jsList):
 *   "src/jsGames/Tetris/TetrisSoundEngine.js",
 *   "src/jsGames/Tetris/TetrisGameLayer.js",
 *   "src/jsGames/Tetris/TetrisGameController.js"
 */

var TetrisGameScene = cc.Scene.extend({
    onEnter: function () {
        this._super();
        var layer = new TetrisGameLayer();
        this.addChild(layer);
    }
});
