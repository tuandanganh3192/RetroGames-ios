/**
 * TriPeaks — TriPeaksController.js — cảnh chơi, cửa vào của cả game.
 *
 * Tên `TriPeaksGameScene` là KHOÁ NỐI VỚI PORTAL (cdn-parts.json khai đúng chuỗi
 * này). Đổi tên biến ở đây là danh sách game bấm vào không mở được gì, và lỗi ấy
 * chỉ hiện trên máy thật.
 *
 * ── MỘT SCENE, BA LỚP CON ───────────────────────────────────────────────
 *
 * Sảnh / bản đồ / bàn chơi là ba cc.Layer thay nhau treo dưới CÙNG MỘT scene.
 * Không có cc.director.runScene nào ở giữa, nên:
 *   · không có cú chuyển cảnh để mà nhìn thấy — nền nỉ xanh vẽ liền mạch qua cả
 *     ba lớp (cùng CardTable.FELT), mắt chỉ thấy chữ và bài đổi;
 *   · atlas bài nạp MỘT LẦN rồi nằm yên suốt phiên, chơi 20 màn liên tiếp không
 *     có cú khựng nào giữa hai màn.
 *
 * ── TUYỆT ĐỐI KHÔNG removeAllChildren() TRÊN SCENE (#248) ───────────────
 *
 * Camera mặc định của cc.Scene là một ĐỨA CON của chính scene. Quét sạch con là
 * quét luôn camera, mà Scene::render duyệt cây node THEO camera: hết camera thì
 * máy xoá nền xong bỏ qua cả cây. Màn đen thui trong khi node vẫn đủ, vẫn
 * visible, update vẫn chạy, log vẫn ra đều — con bệnh đã ngốn gần một ngày ở
 * 2048. `_swap` dưới đây nhớ đúng lớp đang treo và chỉ gỡ mình nó.
 *
 * ── ATLAS: NẠP Ở ĐÂY, GỠ Ở ĐÂY, KHÔNG GỠ Ở GIỮA ─────────────────────────
 *
 * `CardAssets.unload()` CHỈ gọi khi rời hẳn nhóm bài — tức onExit của scene này.
 * Gọi nó giữa hai màn là nạp lại 8 MB texture mỗi ván.
 */

/* global cc, CardAssets, CardProfile, TriPeaksDefs, TriPeaksLevels,
          TriPeaksLobby, TriPeaksMap, TriPeaksBoard */

var TriPeaksGameScene = cc.Scene.extend({

    onEnter: function () {
        this._super();

        // Nạp atlas TRƯỚC khi dựng sảnh, dù sảnh không dùng lá bài nào: nó là
        // việc đồng bộ, làm ngay lúc này thì nó rơi vào đúng cái khoảnh khắc
        // người chơi vừa bấm vào game và còn đang chờ. Để tới lúc bấm PLAY thì
        // cùng ngần ấy mili-giây lại thành một cú khựng giữa hai màn hình.
        CardAssets.preload();
        // 06/11 (reskin JAZZ AGE SKYLINE 1929): theme doi mat / lung bai, ten + gia 8 lung / 5 ban, nen trong van theo
        // ban dang chon - SAU preload (atlas CardKit da nap, theme chi ghi de ham doc khung) va TRUOC khi dung sanh. Ban
        // live khong co file TriPeaksJazz.js -> bo qua, game y nhu cu.
        if (typeof TriPeaksJazz !== 'undefined') TriPeaksJazz.install();

        this._swap(new TriPeaksLobby(this));
    },

    onExit: function () {
        // Chốt sổ rồi mới trả bộ nhớ. Ngược lại thì nếu unload ném lỗi (atlas đã
        // bị scene khác gỡ chẳng hạn) là mất luôn tiến độ vừa chơi.
        CardProfile.flush();
        // tra lai do dung chung (gia / ten / anh lung + ban, mat bai, nen) cho 8 game ngang + Klondike
        if (typeof TriPeaksJazz !== 'undefined') TriPeaksJazz.uninstall();
        CardAssets.unload();
        cc.log('TP: roi nhom bai, da go atlas');
        this._super();
    },

    /**
     * Thay lớp con đang treo. Chỉ gỡ ĐÚNG nó — camera của scene không bị đụng.
     *
     * Nạp lớp mới TRƯỚC rồi mới gỡ lớp cũ: cùng một khung hình nên mắt không bắt
     * được, nhưng cây node không có lúc nào rỗng — lỡ ctor lớp mới ném lỗi thì
     * màn hình vẫn còn lớp cũ chứ không đen thui.
     */
    _swap: function (node) {
        var old = this._content;
        this._content = node;
        this.addChild(node);
        if (old && old.getParent()) old.removeFromParent(true);
    },

    /* ── ba đường đi giữa các lớp ─────────────────────────────────────── */

    /**
     * Vào một màn. Gọi từ SẢNH (nút PLAY), từ BẢN ĐỒ (chạm ô), và từ chính BÀN
     * CHƠI (nút RETRY / NEXT ở bảng tổng kết) — nên nó phải chịu được cả trường
     * hợp lớp đang treo cũng là một TriPeaksBoard.
     */
    startLevel: function (n) {
        n = n | 0;
        if (n < 1) n = 1;
        if (n > TriPeaksDefs.MAX_LEVEL) n = TriPeaksDefs.MAX_LEVEL;
        if (!TriPeaksLevels.get(n)) {
            // Dữ liệu màn hỏng thì về sảnh chứ không dựng bàn rỗng: bàn rỗng là
            // màn hình xanh không nút nào, người chơi phải tắt app.
            cc.log('TP: khong co du lieu man ' + n + ', quay ve sanh');
            this.backToLobby();
            return;
        }
        this._swap(new TriPeaksBoard(this, n));
    },

    /** Mở bảng chọn màn. */
    showMap: function () {
        this._swap(new TriPeaksMap(this));
    },

    /**
     * Về sảnh. Dựng LẠI chứ không giữ sẵn một thể hiện cũ: coin vừa kiếm được,
     * sao vừa ăn và màn vừa mở phải hiện đúng ngay khi quay ra, mà sảnh đọc mấy
     * con số đó lúc dựng.
     */
    backToLobby: function () {
        this._swap(new TriPeaksLobby(this));
    }
});
