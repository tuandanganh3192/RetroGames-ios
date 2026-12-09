/**
 * TwoCars — TwoCarsController.js — cửa vào cảnh chơi.
 *
 * Mở SẢNH (TwoCarsLobby) trước, giống Galaxy Wing: sảnh là nơi đổi skin, điểm danh,
 * xem coin; bấm PLAY mới hoán sang GameLayer. Nút back trong game chạy lại scene này
 * để quay về sảnh.
 */
var TwoCarsGameScene = cc.Scene.extend({
    onEnter: function () {
        this._super();
        this.addChild(new TwoCarsLobby(this));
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
