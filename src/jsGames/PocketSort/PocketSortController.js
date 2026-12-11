/**
 * PocketSort — PocketSortController.js — cửa vào cảnh chơi.
 *
 * KHÔNG CÓ SẢNH (yêu cầu của chủ dự án: "Pocket sort: - ko cần lobby"). Mở game là vào
 * thẳng bàn coin, đúng như bản gốc trong ảnh IMG_0150..0154.
 *
 * Bỏ sảnh đi thì mấy việc sảnh từng gánh phải có chỗ khác đứng, và chúng đã được dời hết
 * vào chính bàn chơi:
 *   • trừ mạng      -> PocketSortGameLayer._startRun(), và chỉ trừ khi mở VÁN MỚI (nạp
 *                      lại ván đang dở thì miễn phí, để Android giết app không mất mạng)
 *   • điểm danh     -> nút lịch trên HUD
 *   • mua booster   -> ba ô booster dưới chân màn
 *   • cài đặt       -> nút bánh răng
 *   • chơi tiếp     -> tự động: ván dở nằm trong PSProfile.run()
 *
 * startGame() vẫn còn để CasualAds hoặc code cũ gọi lại được, nhưng nó chỉ dựng lại bàn
 * chứ không nhận chỉ số màn nữa: chế độ vô tận không có màn.
 */
var PocketSortGameScene = cc.Scene.extend({
    onEnter: function () {
        this._super();
        this.addChild(new PocketSortGameLayer());
    },

    /**
     * Cố ý dựng cảnh MỚI rồi runScene, chứ KHÔNG removeAllChildren() rồi addChild
     * layer khác. Quét sạch con của một cc.Scene là quét luôn camera mặc định — cây
     * node còn nguyên mà chẳng có gì được vẽ, đúng con bug màn đen đã ăn của 2048.
     */
    startGame: function () {
        cc.director.runScene(new PocketSortGameScene());
    }
});
