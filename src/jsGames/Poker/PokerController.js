/**
 * Poker - PokerController.js - cua vao canh choi.
 *
 * Khung man NGANG 800x500 do GUIs.js dat san theo co `portrait` cua muc trong
 * GameList - KHONG dat lai o day.
 *
 * Ten `PokerGameScene` la KHOA NOI VOI PORTAL: phai giong y het o BA cho -
 * `scene` trong cdn-parts.json, `scene` trong GameList.js, va mot `case` trong
 * GUIs.js._runJSScene.
 *
 * Hai man: PokerLobby va PokerTable (MOT ban song suot tran, tu chia van moi).
 * Doi lop con bang _swap, tuyet doi khong removeAllChildren() (#248).
 */

var PokerGameScene = cc.Scene.extend({

    onEnter: function () {
        this._super();
        CardAssets.preload();
        TonkUi.preload();
        // 04/11: ao CHAMPIONSHIP FINAL TABLE (mat bai, lung, 5 ban, avatar, popup, dealer, am thanh) chi song trong
        // scene Poker. Lap SAU preload: anh pkf_* nap luoi khi dung.
        if (typeof PokerFinal !== 'undefined') PokerFinal.install();
        cc.log('POKER: scene mo, do kho luu = ' + CardProfile.botLevel('poker'));
        this._swap(new PokerLobby(this));
    },

    _swap: function (node) {
        var old = this._content;
        this._content = node;
        this.addChild(node);
        if (old && old.getParent()) old.removeFromParent(true);
    },

    /** Sanh -> ban. `opts` = { level (0-2), rules }. */
    startGame: function (opts) {
        this._swap(new PokerTable(this, opts || {}));
    },

    backToLobby: function () {
        this._swap(new PokerLobby(this));
    },

    onExit: function () {
        CardProfile.flush();
        TonkUi.unload();
        if (typeof PokerFinal !== 'undefined') PokerFinal.uninstall();
        this._super();
    }
});
