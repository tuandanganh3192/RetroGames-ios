/**
 * Stack — StackController.js — cửa vào cảnh chơi.
 *
 * Mở SẢNH (StackLobby) trước, cùng lối với Onet / Pocket Sort / Brick Quest:
 * sảnh là nơi xem ví, điểm danh, nhận nhiệm vụ ngày và đổi skin; bấm PLAY mới
 * hoán sang StackGameLayer.
 *
 * startGame KHÔNG nhận tham số nào, và đó là cố ý: khác Onet (bảng thời gian
 * phụ thuộc cặp độ khó/màn, phải truyền vào), Stack chỉ có một luật chơi duy
 * nhất — xếp cao đến khi hụt. Mọi thứ người chơi đã chọn (skin đang dùng) nằm
 * trong STKProfile, nên lớp chơi tự đọc lấy; truyền qua đây chỉ tạo thêm một
 * bản sao nữa để hai bên lệch nhau.
 *
 * Về sảnh thì dựng LẠI sảnh từ đầu, chứ không giữ sẵn một thể hiện cũ: coin vừa
 * kiếm được trong ván và nhiệm vụ vừa hoàn thành phải hiện đúng ngay khi quay
 * ra, mà sảnh đọc mấy con số đó một lần lúc dựng.
 *
 * ── ĐỔI LỚP CON, TUYỆT ĐỐI KHÔNG removeAllChildren() (#248) ───────────
 *
 * Camera mặc định của cc.Scene là một ĐỨA CON của chính scene. Quét sạch con là
 * quét luôn camera, mà Scene::render duyệt cây node theo camera: hết camera thì
 * máy xoá nền xong bỏ qua cả cây. Màn đen thui trong khi node vẫn đủ, vẫn
 * visible, update vẫn chạy, log vẫn ra đều — đúng con bệnh đã ngốn gần một ngày
 * ở 2048 và đã được vá ở Brick Quest. Bản trước của file này gọi
 * removeAllChildren() trong CẢ HAI đường (vào ván và ra sảnh), tức mỗi cú chạm
 * để chơi đều đi qua đúng cái mìn đó.
 *
 * Nhớ đúng lớp con đang treo rồi gỡ mình nó thì camera không bao giờ bị đụng.
 *
 * ── VÀ VÌ SAO ĐIỀU ĐÓ CŨNG LÀ YÊU CẦU "KHÔNG THẤY CHUYỂN CẢNH" ───────
 *
 * Cả hai lớp đều là con của MỘT scene và không có cc.director.runScene nào ở
 * giữa, nên không có cú chuyển cảnh nào để mà nhìn thấy: khung hình cuối của
 * sảnh và khung hình đầu của ván vẽ ra cùng một dải nền, cùng một cột gạch
 * (stkStartRow + stkTopY) và cùng một bầu trời (STKAssets.makeStarField nay ghim
 * bản vẽ, xem chú thích ở đó). Thứ duy nhất đổi là chữ ở trên nó.
 */

var StackGameScene = cc.Scene.extend({

    onEnter: function () {
        this._super();
        this._swap(new StackLobby(this));
    },

    /** Rời game: nhả 3 atlas bánh (~34 MB RAM texture). Lần vào sau STKAssets.preload nạp lại. */
    onExit: function () {
        StackSoundEngine.stopMusic();
        this._super();
        STKAssets.unload();
    },

    /** Thay lớp con đang treo. Chỉ gỡ ĐÚNG nó, camera của scene không bị đụng. */
    _swap: function (node) {
        var old = this._content;
        // Nạp lớp mới TRƯỚC rồi mới gỡ lớp cũ: cùng một khung hình nên mắt không
        // bắt được, nhưng cây node không có lúc nào rỗng — lỡ có ngoại lệ ở
        // ctor lớp mới thì màn hình vẫn còn lớp cũ chứ không đen.
        this._content = node;
        this.addChild(node);
        if (old && old.getParent()) old.removeFromParent(true);
    },

    /** Sảnh -> ván chơi. */
    startGame: function () {
        this._swap(new StackGameLayer(this));
    },

    /** Ván chơi -> sảnh. Xem ghi chú đầu file về việc dựng lại chứ không dùng lại. */
    backToLobby: function () {
        this._swap(new StackLobby(this));
    }
});
