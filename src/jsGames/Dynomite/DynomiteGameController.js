/**
 * Dynomite Ball Shooter Game - Cocos2d-JS Port
 * DynomiteGameController.js - Scene entry point
 *
 * Usage (from GUIs.js or anywhere):
 *   cc.view.setDesignResolutionSize(800, 500, cc.ResolutionPolicy.SHOW_ALL);
 *   cc.director.runScene(new DynomiteGameScene());
 *
 * File load order in project.json (jsList):
 *   "src/jsGames/Dynomite/DynomiteSoundEngine.js",
 *   "src/jsGames/Dynomite/DynomiteGameLayer.js",
 *   "src/jsGames/Dynomite/DynomiteGameController.js"
 */

var DynomiteGameScene = cc.Scene.extend({
    onEnter: function () {
        this._super();
        var layer = new DynomiteGameLayer();
        this.addChild(layer);
    }
});
