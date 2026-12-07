/**
 * BrickQuest — BrickQuestController.js — cửa vào cảnh chơi.
 *
 * Mở SẢNH (BrickQuestLobby) trước, giống Galaxy Wing / Two Cars: sảnh là nơi mua
 * booster, điểm danh, xem kỷ lục; bấm PLAY mới hoán sang GameLayer.
 *
 * Chỉ còn MỘT chế độ chơi (vô tận tính điểm), nên startGame không nhận tham số
 * nữa và openLevels đã bị gỡ cùng với cả màn chọn màn.
 */
var BrickQuestGameScene = cc.Scene.extend({
    onEnter: function () {
        this._super();
        BrickQuestSoundEngine.sceneEnter();
        this._swap(new BrickQuestLobby(this));
    },

    /** Nhạc nền đếm cảnh: bỏ ván về sảnh / RETRY là runScene cảnh mới, ra portal thì tắt (xem sceneExit). */
    onExit: function () {
        BrickQuestSoundEngine.sceneExit();
        this._super();
    },

    /**
     * Thay lớp con đang treo — KHÔNG dùng removeAllChildren().
     *
     * Camera mặc định của cc.Scene là một ĐỨA CON của chính scene. Quét sạch con là
     * quét luôn camera, mà Scene::render duyệt cây node theo camera: hết camera thì
     * máy xoá nền xong bỏ qua cả cây. Màn đen thui trong khi node vẫn đủ, vẫn
     * visible, update vẫn chạy, log vẫn ra đều — đúng con bệnh đã ngốn gần một ngày
     * ở 2048 (xem Game2048GameController._swap). Bản trước của file này gọi
     * removeAllChildren() ngay trong startGame, tức mọi lần bấm PLAY đều đi qua
     * đúng cái mìn đó.
     *
     * Nhớ đúng lớp con đang treo rồi gỡ mình nó thì camera không bao giờ bị đụng.
     */
    _swap: function (node) {
        if (this._content && this._content.getParent()) this._content.removeFromParent(true);
        this._content = node;
        this.addChild(node);
    },

    /**
     * Vào ván.
     *
     * GameLayer còn tự dựng lại chính nó khi bấm RETRY ở bảng kết thúc (xem
     * _tapOver), tức là có hai đường vào ván. Cả hai đều chỉ việc `new
     * BrickQuestGameLayer()` — không còn trạng thái nào phải truyền, nên không có
     * chuyện hai đường lệch nhau.
     */
    startGame: function () {
        this._swap(new BrickQuestGameLayer());
    }
});
