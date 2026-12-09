/**
 * MinesweeperGameController.js — scene của dò mìn, và bộ chuyển giữa sảnh và ván chơi.
 *
 * Đây là tên scene mà src/UI/GameList.js gọi ("MinesweeperGameScene"), nên tên biến
 * này KHÔNG được đổi.
 *
 * Game chạy màn NGANG: GUIs.runJSGameScene chỉ bật khung dọc cho game nào khai
 * `portrait: true` trong GameList, mà dò mìn không khai. Khung của nó vì thế là
 * 800x500 FIXED_HEIGHT — cao ghim 500, ngang dôi theo tỉ lệ máy.
 *
 * ══ VÌ SAO ĐỔI MÀN BẰNG _swap CHỨ KHÔNG BẰNG runScene ═══════════════════════
 *
 * Hai layer (sảnh, ván chơi) thay nhau trong CÙNG một scene. Đổi bằng
 * cc.director.runScene thì mỗi lần về sảnh là dựng lại cả scene, và quan trọng hơn:
 * runScene không để lại scene nào để pop về, nên nút back cứng của Android mất đích.
 *
 * Và tuyệt đối KHÔNG dùng removeAllChildren() trên scene để dọn màn cũ.
 *
 * Camera mặc định của cocos là một node CON của scene. Quét sạch con của scene là
 * quét luôn camera: cây node vẫn còn nguyên, layer mới vẫn được thêm vào, không có
 * lỗi nào được ném ra — nhưng không gì được vẽ nữa và ta được một màn hình đen câm.
 * Đúng lỗi đã làm 2048 đen màn. Nên chỉ gỡ đúng node mình đã thêm.
 */

var MinesweeperGameScene = cc.Scene.extend({

    onEnter: function () {
        this._super();
        this._content = null;
        this._showLobby();
    },

    _swap: function (node) {
        if (this._content && this._content.getParent()) this._content.removeFromParent(true);
        this._content = node;
        this.addChild(node);
    },

    _showLobby: function () {
        var self = this;
        this._swap(new MinesweeperLobby(function (diff) { self._showGame(diff); }));
    },

    _showGame: function (diff) {
        var self = this;
        this._swap(new MinesweeperGameLayer(diff, function () { self._showLobby(); }));
    }
});
