/**
 * TwoCars — TwoCarsController.js — cửa vào cảnh chơi.
 *
 * Mở SẢNH (TwoCarsLobby) trước, giống Galaxy Wing: sảnh là nơi đổi chủ đề, điểm danh,
 * xem coin; bấm PLAY mới hoán sang GameLayer. Nút back trong game chạy lại scene này
 * để quay về sảnh.
 *
 * Sảnh và ván dùng chung bộ ảnh của chủ đề đang chọn (tc_<t> + tc_<t>_ui + ảnh thẻ), nạp một lần; chỉ trả texture khi
 * rời hẳn cảnh (onExit) — chuyển qua lại sảnh / ván không nạp lại gì.
 */
var TwoCarsGameScene = cc.Scene.extend({
    onEnter: function () {
        this._super();
        _tcCoinsShown = -1;          // vào Two Cars: ví sảnh đếm từ 0 lên (xem TwoCarsLobby)
        this.addChild(new TwoCarsLobby(this));
    },

    onExit: function () {
        this._super();
        TwoCarsSoundEngine.stopAll();
        tcUnloadAll();
    },

    startGame: function () {
        this.removeAllChildren();
        this.addChild(new TwoCarsGameLayer());
    },

    /**
     * Từ ván chơi lùi về sảnh. Nút "< BACK" trong GameLayer gọi hàm này (tìm qua
     * cc.director.getRunningScene) thay vì bật popup "LEAVE GAME?".
     *
     * Dựng sảnh MỚI chứ không cất sảnh cũ đi rồi bật lại: sảnh đọc coin, skin đang
     * chọn và trạng thái điểm danh ngay lúc dựng, mà ván vừa chơi thì vừa cộng
     * coin xong — bật lại sảnh cũ là ví hiện số của lúc trước khi chơi.
     */
    toLobby: function () {
        this.removeAllChildren();
        this.addChild(new TwoCarsLobby(this));
    }
});
