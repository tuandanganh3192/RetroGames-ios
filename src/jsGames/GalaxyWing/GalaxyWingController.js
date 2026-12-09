/**
 * GalaxyWing — GalaxyWingController.js — cửa vào cảnh chơi.
 *
 * Khác 13 game casual còn lại: cảnh này mở SẢNH (GalaxyWingLobby) trước chứ không
 * vào thẳng màn chơi. Sảnh là nơi tiêu coin, điểm danh, xem nhiệm vụ; bấm PLAY mới
 * hoán sang GameLayer. Làm ở tầng scene thế này để không phải đụng GUIs.runJSGameScene
 * hay xoay màn thêm lần nào — cả sảnh lẫn màn chơi dùng chung khung dọc đã dựng sẵn.
 *
 * Nút LOBBY ở màn kết ván chạy lại chính scene này (cc.director.runScene), nên
 * onEnter luôn đưa người chơi về đúng sảnh.
 */
var GalaxyWingGameScene = cc.Scene.extend({
    onEnter: function () {
        this._super();
        GalaxyWingSoundEngine.sceneEnter();
        this.addChild(new GalaxyWingLobby(this));
    },

    // ra danh sách game (không còn cảnh Galaxy Wing nào) thì engine tắt nhạc, xem sceneExit
    onExit: function () {
        GalaxyWingSoundEngine.sceneExit();
        this._super();
    },

    /**
     * Bản đồ gọi khi người chơi chọn một màn: bỏ sảnh, dựng màn chơi.
     * `stage` bỏ trống thì GameLayer tự bắt đầu từ màn 1.
     */
    startGame: function (stage) {
        this.removeAllChildren();
        this.addChild(new GalaxyWingGameLayer(stage));
    }
});
