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

    // Rời scene (về danh sách game, hoặc dựng lại sảnh) thì nhả bộ ảnh thế giới (~24 MB texture). Sảnh / lớp chơi
    // mới tự nạp lại qua ONAssets.preload.
    onExit: function () {
        onSkinUnload();
        // Nhạc nền: về sảnh (runScene(new OnetGameScene())) thì để bài chạy tiếp; rời hẳn game thì tắt. Lúc onExit cảnh
        // mới chưa vào chỗ -> hỏi lại ở nhịp sau.
        setTimeout(function () {
            var s = cc.director.getRunningScene();
            if (!(s instanceof OnetGameScene)) OnetSoundEngine.stopMusic();
        }, 0);
        this._super();
    },

    startGame: function (mode, level) {
        this.removeAllChildren();
        this.addChild(new OnetGameLayer(mode, level));
    }
});
