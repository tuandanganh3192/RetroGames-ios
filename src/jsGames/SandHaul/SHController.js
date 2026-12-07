// FILE: src/jsGames/SandHaul/SHController.js
/**
 * Scene của Sky Sand: Airport Jam (tên mã SandHaul; portal gọi `new SandHaulGameScene()` trong GUIs._runJSScene, xoay
 * dọc sẵn vì GameList khai portrait). Sảnh (SHLobby) -> màn (SHBoard) -> popup thắng / thua trong màn.
 * Đổi màn hình bằng cách thay đúng MỘT lớp con (_swap) — không removeAllChildren() lên scene (mất camera, màn đen).
 * Phím back bắt ở onKeyReleased (onKeyPressed không nhận back của Android) rồi chuyển cho lớp đang treo.
 */
var SandHaulGameScene = cc.Scene.extend({
    onEnter: function () {
        this._super();
        var self = this;
        SHSave.load();
        SHArt.preload();
        cc.eventManager.addListener(cc.EventListener.create({
            event: cc.EventListener.KEYBOARD,
            onKeyReleased: function (code, ev) {
                if (SHAds.testKey(code, self._content)) return;  // gói test: phím DPAD thử banner / thắng ngay
                if (code !== cc.KEY.back && code !== cc.KEY.escape) return;
                if (ev && ev.stopPropagation) ev.stopPropagation();
                var c = self._content;
                if (c && c.onBack) c.onBack();
            }
        }), this);
        this.toLobby();
    },

    onExit: function () {
        SHSave.flush();
        SHSound.stopAll();
        SHArt.unload();
        this._super();
    },

    _swap: function (node) {
        var old = this._content;
        this._content = node;
        this.addChild(node);
        if (old && old.getParent()) old.removeFromParent(true);
        SHFx.reset();
    },

    toLobby: function () { this._swap(new SHLobby(this)); },

    /** level = số màn người chơi thấy (quay vòng trong SHLevels.indexFor); attempt = lần thử lại (đổi hạt giống). */
    startLevel: function (level, attempt) {
        var S = SHSave.get();
        S.plays++;
        SHSave.flush();
        SHArt.drop('home', ['play']);                // sảnh xong: nhả sh_home (giữ trang chung của màn chơi)
        this._swap(new SHBoard(this, Math.max(1, level | 0), attempt | 0));
    },

    exitGame: function () {
        SHSave.flush();
        SHSound.stopAll();
        if (typeof GameUtils !== 'undefined' && GameUtils.backToMainScene) GameUtils.backToMainScene();
    }
});
