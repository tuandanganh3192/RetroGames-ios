/**
 * Game2048GameController.js — scene của 2048, và là chỗ chuyển qua lại giữa SẢNH và
 * MÀN CHƠI.
 *
 * Vào scene: hiện sảnh chọn cỡ bàn.
 *   startGame(n)   sảnh -> màn chơi bàn n x n
 *   backToLobby()  màn chơi -> sảnh
 *
 * ══ VÌ SAO ĐỔI QUA LẠI TRONG MỘT SCENE, KHÔNG PHẢI HAI SCENE ═══════════════
 *
 * Hai scene thì mỗi lần đổi là một lần runScene, mà runScene huỷ scene cũ và dựng lại
 * scene mới từ đầu — trên máy yếu là một nhịp đen màn hình mỗi lần bấm "BOARD SIZE" ở
 * bảng kết ván. Ở đây chỉ có một scene, đổi qua lại là thay lớp con.
 *
 * ══ VÌ SAO DỰNG LẠI SẢNH TỪ ĐẦU MỖI LẦN QUAY VỀ ════════════════════════════
 *
 * backToLobby() new một Game2048Lobby mới chứ không giữ sẵn một cái rồi cho hiện lại.
 * Sảnh đọc kỷ lục lúc DỰNG (dòng "BEST ..." dưới lưới); giữ lại cái cũ thì người chơi
 * vừa phá kỷ lục xong, quay về sảnh vẫn thấy con số cũ — đúng lúc đáng khoe nhất.
 * Đây là lối cùng dùng với các sảnh khác trong repo (xem StackController.js).
 *
 * Danh sách file nạp (cdn-parts.json -> games.Game2048.files), ĐÚNG THỨ TỰ:
 *   Game2048Defs.js         (hằng số, màu, hình học, luật bàn cờ — không phụ thuộc ai)
 *   Game2048Profile.js      (cần G2_SIZES của Defs)
 *   Game2048SoundEngine.js  (độc lập)
 *   Game2048GameLayer.js    (cần Defs + Profile + Sound)
 *   Game2048Tutorial.js     (cần Defs + Profile)
 *   Game2048Lobby.js        (cần Defs + Profile + Tutorial)
 *   Game2048GameController.js
 */

var Game2048GameScene = cc.Scene.extend({

    /** Nạp hai atlas khối gỗ (g2ArtUse) trước khi dựng sảnh; rời hẳn 2048 thì trả texture (g2ArtFree). */
    onEnter: function () {
        this._super();
        g2ArtUse();
        this._showLobby();
    },

    onExit: function () {
        this._super();
        g2ArtFree();
        G2048Sound.stopMusic();
    },

    /**
     * Thay lớp con đang hiển thị.
     *
     * ══ VÌ SAO KHÔNG DÙNG removeAllChildren() ══════════════════════════════
     *
     * Camera mặc định của một cc.Scene là MỘT ĐỨA CON của chính scene đó. Quét sạch
     * con là quét luôn camera, mà Scene::render duyệt cây node THEO camera — không
     * còn cái nào thì máy xoá nền xong bỏ qua toàn bộ cây. Kết quả: màn hình đen thui
     * trong khi cây node vẫn đủ, vẫn visible, vòng lặp vẫn chạy, log vẫn ra đều. Mất
     * gần một ngày mới lần ra vì mọi thứ kiểm tra được đều báo "bình thường" — kể cả
     * một cc.LayerColor đỏ gắn thẳng vào cũng không hiện.
     *
     * Chỗ này lại là chỗ dễ dính nhất repo: _showLobby() chạy ngay trong onEnter,
     * tức camera bị bay từ khung hình ĐẦU TIÊN, nên 2048 đen ngay từ lúc bấm vào
     * chứ không đen sau một thao tác nào cả.
     *
     * Nhớ đúng lớp con đang treo rồi gỡ mình nó thì camera không bao giờ bị đụng tới.
     */
    _swap: function (node) {
        if (this._content && this._content.getParent()) this._content.removeFromParent(true);
        this._content = node;
        this.addChild(node);
    },

    _showLobby: function () {
        this._swap(new Game2048Lobby(this));
    },

    /** @param n cỡ bàn. Bỏ trống thì lấy lựa chọn đã lưu. */
    startGame: function (n) {
        this._swap(new Game2048GameLayer(n || G2Profile.size(), this));
    },

    backToLobby: function () {
        this._showLobby();
    }
});
