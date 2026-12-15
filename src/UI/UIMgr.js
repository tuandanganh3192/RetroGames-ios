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
        this._waitGui = [];
        return true;
    },

    /**
     * Popup "mời" của menu: mỗi lúc chỉ MỘT cái (anh 08/12: cài mới, chơi 2 game, về menu thấy RATE và NEW GAME đè
     * nhau). RATE hiện ngay lúc về menu, NEW GAME hiện khi tải xong ảnh — hai đường không biết nhau. Cái đến sau
     * xếp hàng trong _waitGui, cái đang mở đóng (removeGuiInList) thì cái tiếp theo mới hiện.
     */
    WAIT_POPUP_IDS: [GuiId.POPUP_NEW_GAME, GuiId.POPUP_RATE_APP],

    isWaitPopup: function (guiId) {
        return this.WAIT_POPUP_IDS.indexOf(guiId) >= 0;
    },

    /** Đang có popup mời nào mở thật không (còn gắn trên cây node). */
    hasOpenWaitPopup: function () {
        for (var i = 0; i < this.WAIT_POPUP_IDS.length; i++) {
            var g = this._listGui[this.WAIT_POPUP_IDS[i]];
            if (g && g.getParent && g.getParent()) return true;
        }
        return false;
    },

    addGui: function (gui, guiId, layerId) {
        if (this.isWaitPopup(guiId) && this.hasOpenWaitPopup()) {
            for (var w = 0; w < this._waitGui.length; w++) {
                if (this._waitGui[w].guiId === guiId) return;   // cùng loại đã chờ sẵn: bỏ cái mới
            }
            gui.retain();
            this._waitGui.push({ gui: gui, guiId: guiId, layerId: layerId });
            return;
        }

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
        if (this.isWaitPopup(guiId) && this._waitGui.length > 0) {
            // Gọi giữa lúc popup cũ đang tự gỡ: hiện cái kế ở khung sau cho cây node yên rồi mới thêm.
            var self = this;
            setTimeout(function () { self.showNextWaitPopup(); }, 0);
        }
    },

    showNextWaitPopup: function () {
        if (this._waitGui.length === 0 || this.hasOpenWaitPopup()) return;
        var next = this._waitGui.shift();
        this.addGui(next.gui, next.guiId, next.layerId);
        next.gui.release();
    },

    removeAllGui: function () {
        for (var guiId in this._listGui) {
            var gui = this._listGui[guiId];
            gui.setVisible(false);
            gui.destroy();
        }
    }
});