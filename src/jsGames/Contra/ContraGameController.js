/**
 * Contra Clone - Cocos2d-JS JSB Port
 * ContraGameController.js - Scene entry point
 *
 * Usage (from GUIs.js):
 *   cc.view.setDesignResolutionSize(800, 500, cc.ResolutionPolicy.FIXED_HEIGHT);
 *   cc.director.runScene(new ContraGameScene());
 */

var ContraGameScene = cc.Scene.extend({
    onEnter: function () {
        this._super();
        var layer = new ContraGameLayer();
        this.addChild(layer);
    }
});
