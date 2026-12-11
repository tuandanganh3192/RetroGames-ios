/**
 * Super Mario Clone - Cocos2d-JS Port
 * SMGameController.js - Scene entry point
 *
 * Usage (from GUIs.js or anywhere):
 *   cc.view.setDesignResolutionSize(800, 500, cc.ResolutionPolicy.SHOW_ALL);
 *   cc.director.runScene(new SMGameScene());
 */

var SMGameScene = cc.Scene.extend({
    onEnter: function () {
        this._super();
        var layer = new SMGameLayer();
        this.addChild(layer);
    }
});
