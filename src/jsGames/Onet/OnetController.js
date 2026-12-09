/**
 * Onet — OnetController.js — cửa vào cảnh chơi.
 *
 * Mở SẢNH (OnetLobby) trước, giống Pocket Sort / Block Rush / Brick Quest: sảnh
 * là nơi chọn độ khó, xem ví, điểm danh, mua vật phẩm; bấm PLAY mới hoán sang
 * GameLayer.
 *
 * startGame nhận CẢ độ khó lẫn số màn. Hai thứ đó đi liền nhau: bảng thời gian
 * của bản gốc (i3.java:798) là hàm của cặp (độ khó, màn), tách ra là lớp chơi
 * phải tự đi hỏi Profile lần nữa — thêm một chỗ nữa để hai bên lệch nhau.
 *
 * Nút BACK trong ván cũng chạy runScene(new OnetGameScene()) chứ không gọi
 * ngược lên scene đang chạy: về sảnh là dựng lại sảnh từ đầu, để ví coin và
 * tiến độ màn vừa cập nhật hiện đúng ngay.
 */
var OnetGameScene = cc.Scene.extend({
    onEnter: function () {
        this._super();
        this.addChild(new OnetLobby(this));
    },

    startGame: function (mode, level) {
        this.removeAllChildren();
        this.addChild(new OnetGameLayer(mode, level));
    }
});
