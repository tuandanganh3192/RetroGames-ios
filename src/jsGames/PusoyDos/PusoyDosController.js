/**
 * Pusoy Dos - PusoyDosController.js - cua vao canh choi.
 *
 * Khung man NGANG 800x500 do GUIs.js dat san theo co `portrait` cua muc trong
 * GameList - KHONG dat lai o day.
 *
 * Ten `PusoyDosGameScene` la KHOA NOI VOI PORTAL: phai giong y het o BA cho -
 * `scene` trong cdn-parts.json, `scene` trong GameList.js, va mot `case` trong
 * GUIs.js._runJSScene.
 *
 * Hai man: PusoyDosLobby (chon cap bot / so ghe / coin moi la) va PusoyDosTable
 * (MOT ban song suot tran, tu chia van moi). Doi lop con bang _swap, tuyet doi
 * khong removeAllChildren() (mat camera cua scene - #248).
 */

var PusoyDosGameScene = cc.Scene.extend({

    onEnter: function () {
        this._super();
        CardAssets.preload();
        TonkUi.preload();
        // 03/11: ao MANILA SKYLINE NIGHTS (mat bai, lung, 5 ban, avatar, popup, am thanh) chi song trong scene
        // Pusoy Dos. Lap SAU preload: anh pds_* nap luoi khi dung, khong don het vao VRAM luc mo scene.
        if (typeof PusoyDosSkyline !== 'undefined') PusoyDosSkyline.install();
        cc.log('PUSOYDOS: scene mo, do kho luu = ' + CardProfile.botLevel('pusoydos'));
        this._swap(new PusoyDosLobby(this));
    },

    _swap: function (node) {
        var old = this._content;
        this._content = node;
        this.addChild(node);
        if (old && old.getParent()) old.removeFromParent(true);
    },

    /** Sanh -> ban. `opts` = { level (0-2), rules }. */
    startGame: function (opts) {
        this._swap(new PusoyDosTable(this, opts || {}));
    },

    backToLobby: function () {
        this._swap(new PusoyDosLobby(this));
    },

    onExit: function () {
        CardProfile.flush();
        TonkUi.unload();
        if (typeof PusoyDosSkyline !== 'undefined') PusoyDosSkyline.uninstall();
        this._super();
    }
});
