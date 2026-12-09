/**
 * Lines7Controller.js
 * cc.Scene của 7x7 Lines. Vào là ra SẢNH, bấm PLAY mới vào ván.
 *
 * Giống hệt BrickQuestController: cảnh chỉ là cái vỏ đổi giữa Lobby và GameLayer,
 * nên nút back trong ván chỉ cần runScene(new Lines7GameScene()) là về đúng sảnh.
 */
var Lines7GameScene = cc.Scene.extend({
    onEnter: function () {
        this._super();
        Lines7SoundEngine.sceneEnter();   // nhạc nền đếm cảnh: ra portal thì tắt (xem sceneExit)
        L7Assets.ensure();
        this.addChild(new Lines7Lobby(this));
    },
    /** Gỡ atlas (~14 MB RAM texture) khi rời hẳn game về danh sách game của app. Ván -> sảnh
     *  là runScene sang một Lines7GameScene mới; chỗ đó gọi L7Assets.hold() trước để lần gỡ
     *  này bỏ qua, khỏi giải mã lại atlas mỗi lần đi lại. */
    onExit: function () {
        this._super();
        L7Assets.unload();
        Lines7SoundEngine.sceneExit();
    },
    /**
     * `resume` là bàn cờ đã lưu (L7Profile.loadRun()) hoặc null để chơi ván mới.
     *
     * Cảnh chỉ chuyển tiếp chứ không tự đọc ván dở: sảnh đã phải đọc nó rồi để vẽ
     * ảnh thu nhỏ trong ô "Resume Game", đọc lại ở đây là mở đường cho hai bên nhìn
     * thấy hai bàn cờ khác nhau nếu người chơi bấm đúng lúc ván vừa bị xoá.
     */
    startGame: function (resume) {
        this.removeAllChildren();
        this.addChild(new Lines7GameLayer(resume || null));
    }
});
