/**
 * Match-Three Game - Cocos2d-JS Port
 * MatchThreeGameController.js - Scene entry point
 *
 * Usage (from GUIs.js or anywhere):
 *   cc.view.setDesignResolutionSize(800, 500, cc.ResolutionPolicy.SHOW_ALL);
 *   cc.director.runScene(new MatchThreeGameScene());
 *
 * File load order in project.json (jsList):
 *   "src/jsGames/MatchThree/MatchThreeSoundEngine.js",
 *   "src/jsGames/MatchThree/MatchThreeGameLayer.js",
 *   "src/jsGames/MatchThree/MatchThreeGameController.js"
 */

var MatchThreeGameScene = cc.Scene.extend({
    onEnter: function () {
        this._super();
        var layer = new MatchThreeGameLayer();
        this.addChild(layer);
    }
});
