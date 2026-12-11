// FILE: src/jsGames/PipoRun/PRController.js
/**
 * Scene Super Pipo Run (portal gọi `new PipoRunGameScene()` trong GUIs._runJSScene; khung NGANG 800x500 FIXED_HEIGHT do
 * runJSGameScene đặt). Lần đầu mở: trailer công chúa bị bắt rồi tới sảnh; sau đó vào thẳng sảnh (STORY xem lại).
 * Đổi màn hình bằng cách thay đúng MỘT lớp con (_swap) — không removeAllChildren() lên scene (mất camera, màn đen).
 * Phím back bắt ở onKeyReleased (onKeyPressed không nhận back của Android) rồi chuyển cho lớp đang treo.
 */
var PipoRunGameScene = cc.Scene.extend({
    onEnter: function () {
        this._super();
        var self = this;
        PRSave.load();
        PRArt.preload();
        PRSound.init();
        cc.eventManager.addListener(cc.EventListener.create({
            event: cc.EventListener.KEYBOARD,
            onKeyReleased: function (code, ev) {
                if (code !== cc.KEY.back && code !== cc.KEY.escape) return;
                if (ev && ev.stopPropagation) ev.stopPropagation();
                var c = self._content;
                if (c && c.onBack) c.onBack();
            }
        }), this);
        if (!PRSave.get().trailer && typeof PRTrailer !== 'undefined') this.playTrailer();
        else this._swap(new PRLobby(this));
    },

    onExit: function () {
        PRSave.flush();
        PRSound.stopAll();
        PRArt.unload();
        this._super();
    },

    _swap: function (node) {
        var old = this._content;
        this._content = node;
        this.addChild(node);
        if (old && old.getParent()) old.removeFromParent(true);
    },

    /** Vào màn idx; conts = số CONTINUE đã dùng (CONTINUE ở GAME OVER gọi lại với conts + 1). */
    startLevel: function (idx, conts) {
        PRSound.stopAll();
        this._swap(new PRPlay(this, idx, conts));
    },

    playTrailer: function () {
        PRSound.stopAll();
        var self = this;
        this._swap(new PRTrailer(function () {
            PRSave.get().trailer = true;
            PRSave.flush();
            self.toLobby();
        }));
    },

    toLobby: function (won) {
        PRSound.stopAll();
        this._swap(new PRLobby(this, won));
    },

    exitGame: function () {
        PRSave.flush();
        PRSound.stopAll();
        GameUtils.backToMainScene();
    }
});
