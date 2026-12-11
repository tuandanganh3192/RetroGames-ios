// FILE: src/jsGames/SkewerSort/SSController.js
/**
 * Scene của Skewer Sort (portal gọi `new SkewerSortGameScene()` trong GUIs._runJSScene, xoay dọc sẵn).
 * Đổi màn hình bằng cách thay đúng MỘT lớp con (_swap) — không removeAllChildren() lên scene (mất camera, màn đen).
 * Phím back bắt ở onKeyReleased (onKeyPressed không nhận back của Android) rồi chuyển cho lớp đang treo.
 */
var SkewerSortGameScene = cc.Scene.extend({
    onEnter: function () {
        this._super();
        var self = this;
        SSSave.load();
        SSArt.setTheme(SSArt.themeFor(SSSave.get().theme));  // trước preload: theme theo lịch (hoặc cheat ép) -> thư mục ảnh + chữ
        SSArt.preload();
        SSSound.init();
        cc.eventManager.addListener(cc.EventListener.create({
            event: cc.EventListener.KEYBOARD,
            onKeyReleased: function (code, ev) {
                if (code !== cc.KEY.back && code !== cc.KEY.escape) return;
                if (ev && ev.stopPropagation) ev.stopPropagation();
                var c = self._content;
                if (c && c.onBack) c.onBack();
            }
        }), this);
        this._swap(new SSLobby(this));
    },

    onExit: function () {
        SSSave.flush();
        SSSound.stopAll();
        SSArt.unload();
        this._super();
    },

    _swap: function (node) {
        var old = this._content;
        this._content = node;
        this.addChild(node);
        if (old && old.getParent()) old.removeFromParent(true);
    },

    startLevel: function (n) {
        n = Math.max(1, n | 0);
        this._swap(new SSBoard(this, n));
    },

    /**
     * Cheat chọn theme ở sảnh (gói test): pick = 'auto' (theo lịch) / 'halloween' / 'noel'. Lưu hồ sơ, gỡ atlas theme cũ
     * nếu đổi, nạp theme mới, dựng lại sảnh (bàn chơi dựng lúc vào màn nên không cần).
     */
    switchTheme: function (pick) {
        var pr = SSSave.get();
        pr.theme = pick;
        SSSave.flush();
        SSArt.setTheme(SSArt.themeFor(pick));
        SSArt.preload();
        this._themeToast = true;                             // sảnh mới báo tên theme vừa chọn
        this._swap(new SSLobby(this));
    },

    backToLobby: function () {
        SSSound.music(false);
        this._swap(new SSLobby(this));
    },

    exitGame: function () {
        SSSave.flush();
        SSSound.stopAll();
        GameUtils.backToMainScene();
    }
});
