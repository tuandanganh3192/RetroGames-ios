/**
 * Sky Shooter — Cocos2d-JS JSB Port
 * SkyShooterController.js — Scene entry point
 */
var SkyShooterGameScene = cc.Scene.extend({
    onEnter: function () {
        this._super();
        var layer = new SkyShooterGameLayer();
        this.addChild(layer);
    }
});
