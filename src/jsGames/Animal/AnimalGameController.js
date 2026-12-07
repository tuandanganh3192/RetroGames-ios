/**
 * AnimalGameController.js
 * Scene entry point for Animal Link game.
 *
 * Usage (from GUIs.js):
 *   cc.director.runScene(new AnimalGameScene());
 */

var AnimalGameScene = cc.Scene.extend({
    onEnter: function() {
        this._super();
        this.addChild(new AnimalGameLayer());
    }
});
