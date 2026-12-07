var MAX_LAYER = 7;

var LayerId = {
    LAYER_GUI: 0,
    LAYER_EFFECT_GAME: 1,
    LAYER_POPUP: 2,
    LAYER_POPUP_ONE_BY_ONE: 3,
    LAYER_MENU: 4,
    LAYER_EFFECT_GUI: 5,
    LAYER_LOADING: 6
};

var LayerMgr = cc.Class.extend({
    layerList: [],

    addLayers: function (scene) {
        for (var i = 0; i < MAX_LAYER; i++) {
            var layer = new cc.Layer();
            scene.addChild(layer);
            this.layerList.push(layer);
        }
    },

    getLayerByIndex: function (index) {
        if (index < 0 || index > MAX_LAYER)
            return null;
        return this.layerList[index];
    }

});

var GuiId = {
    SPLASH: 0,
    START: 1,
    POPUP_FORCE_UPDATE: 2,
    POPUP_NEW_GAME: 3,
    POPUP_RATE_APP: 4,
    CASUAL_GAMES: 5,
    POPUP_CONFIRM: 6
};


var GuiMgr = cc.Class.extend({
    ctor: function () {
        this._listGui = {};
        this._queueGui = [];
        return true;
    },

    addGui: function (gui, guiId, layerId) {

        if ((layerId == LayerId.LAYER_POPUP_ONE_BY_ONE) && (gv.layerMgr.getLayerByIndex(layerId).getChildrenCount() > 0)) {
            this.addGuiToQueue(gui, guiId);
            return;
        }

        this._listGui[guiId] = gui;
        gui.id = guiId;
        gv.layerMgr.getLayerByIndex(layerId).addChild(gui);
    },

    addGuiToQueue: function (gui, guiId) {
        if (this._queueGui.indexOf(gui) == -1) {
            this._queueGui.push(gui);
            gui.id = guiId;
            gui.retain();
        }
    },

    isQueueGuiEmpty: function () {
        return (this._queueGui.length == 0);
    },

    getNextGuiFromQueue: function () {
        var gui = this._queueGui[0];
        this._queueGui.splice(0, 1);
        return gui;
    },

    getGuiById: function (guiId) {
        if (guiId in this._listGui) {
            return this._listGui[guiId];
        }
        return null;
    },

    removeGuiInList: function (guiId) {
        delete this._listGui[guiId];
    },

    removeAllGui: function () {
        for (var guiId in this._listGui) {
            var gui = this._listGui[guiId];
            gui.setVisible(false);
            gui.destroy();
        }
    }
});