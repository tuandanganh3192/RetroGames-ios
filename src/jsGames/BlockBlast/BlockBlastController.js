/**
 * Block Rush — BlockBlastController.js — cửa vào cảnh chơi.
 *
 * Mở SẢNH (BlockBlastLobby) trước, giống Galaxy Wing / Two Cars / Brick Quest:
 * sảnh là nơi đổi skin khối, điểm danh, nhận nhiệm vụ, xem coin; bấm PLAY mới
 * hoán sang GameLayer.
 *
 * Nút BACK trong ván cũng chạy runScene(new BlockBlastGameScene()) chứ không
 * gọi startGame ngược — nghĩa là thoát ván luôn trở về sảnh với ví và nhiệm vụ
 * đã cập nhật, không có đường nào lọt thẳng vào một ván mới.
 */
var BlockBlastGameScene = cc.Scene.extend({
    onEnter: function () {
        this._super();
        this.addChild(new BlockBlastLobby(this));
    },

    /**
     * Rời hẳn Block Blast: trả hết atlas + nền (bbArtUse nạp dồn theo skin, xem BlockBlastAssets.js), tắt nhạc.
     * BACK trong ván dựng scene MỚI: scene cũ onExit (tắt nhạc ván) chạy trước scene mới onEnter (sảnh bật m_lobby).
     */
    onExit: function () {
        this._super();
        BlockBlastSoundEngine.stopMusic();
        bbArtFree();
    },

    /**
     * `resume` là bản lưu ván dở (BBProfile.loadRun()) hoặc bỏ trống cho ván
     * mới. Quyết định nằm ở SẢNH, không ở đây và cũng không trong GameLayer:
     * sảnh là chỗ duy nhất người chơi bấm được PLAY hay RESUME, nên nó cũng là
     * chỗ duy nhất biết người chơi vừa chọn cái nào.
     */
    startGame: function (resume) {
        this.removeAllChildren();
        this.addChild(new BlockBlastGameLayer(resume || null));
    }
});
