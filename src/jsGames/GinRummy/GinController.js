/**
 * GinRummy — GinController.js — cửa vào cảnh chơi.
 *
 * Khung màn: NGANG 800x500, cc.ResolutionPolicy.FIXED_HEIGHT. Không đặt ở đây —
 * GUIs.js đã đặt sẵn trước khi chạy scene, dựa vào cờ `portrait` của mục trong
 * GameList. Đặt lại lần nữa trong này là hai chỗ cùng quyết một thứ, và chỗ nào
 * chạy sau thì thắng — kiểu lỗi chỉ lộ ra trên máy thật.
 *
 * Tên `GinRummyGameScene` là KHOÁ NỐI VỚI PORTAL (GameList trỏ tới đúng chuỗi
 * này). Đổi tên biến là chạm vào ô game xong màn đen, không log gì.
 *
 * Mở SẢNH trước rồi mới vào bàn, cùng lối với Stack / Onet / Brick Quest: sảnh
 * là nơi xem ví, điểm danh, mua lượt xem bài và chọn độ khó; bấm PLAY mới hoán
 * sang GinTable.
 *
 * Về sảnh thì DỰNG LẠI sảnh từ đầu chứ không giữ sẵn một thể hiện cũ: coin vừa
 * thắng trong trận và số ván vừa chơi phải hiện đúng ngay khi quay ra, mà sảnh
 * đọc mấy con số đó đúng một lần lúc dựng.
 *
 * ── ĐỔI LỚP CON, TUYỆT ĐỐI KHÔNG removeAllChildren() (#248) ──────────────
 *
 * Camera mặc định của cc.Scene là một ĐỨA CON của chính scene. Quét sạch con là
 * quét luôn camera, mà Scene::render duyệt cây node theo camera: hết camera thì
 * máy xoá nền xong bỏ qua cả cây. Màn đen thui trong khi node vẫn đủ, vẫn
 * visible, update vẫn chạy, log vẫn ra đều — đúng con bệnh đã ngốn gần một ngày
 * ở 2048 và đã được vá ở Brick Quest và Stack.
 *
 * Nhớ đúng lớp con đang treo rồi gỡ mình nó thì camera không bao giờ bị đụng.
 */

var GinRummyGameScene = cc.Scene.extend({

    onEnter: function () {
        this._super();
        // Nạp atlas bộ bài NGAY, không đợi lúc dựng lá đầu tiên: sảnh có quạt bài
        // trang trí nên nó cần atlas, và nạp ở đây thì cú chạm PLAY không phải
        // gánh thêm một lần giải nén 2048x1024.
        CardAssets.preload();
        // 02/11: ao Vegas (mat bai, lung, 5 ban, avatar) chi song trong scene Gin.
        GinVegas.install();
        this._swap(new GinLobby(this));
    },

    /** Thay lớp con đang treo. Chỉ gỡ ĐÚNG nó, camera của scene không bị đụng. */
    _swap: function (node) {
        var old = this._content;
        // Nạp lớp mới TRƯỚC rồi mới gỡ lớp cũ: cùng một khung hình nên mắt không
        // bắt được, nhưng cây node không có lúc nào rỗng — lỡ ctor lớp mới ném
        // ngoại lệ thì màn hình vẫn còn lớp cũ chứ không đen.
        this._content = node;
        this.addChild(node);
        if (old && old.getParent()) old.removeFromParent(true);
    },

    /**
     * Sảnh -> bàn chơi.
     *
     * Độ khó truyền THẲNG từ sảnh xuống chứ không để bàn tự đọc CardProfile lại:
     * người chơi vừa bấm nút DE/THUONG/KHO và đang nhìn nó sáng, nên con số ở
     * bàn phải là đúng con số đó. Sảnh có ghi vào hồ sơ rồi, nhưng đọc lại là
     * mở thêm một đường cho hai bên lệch nhau.
     */
    startGame: function (levelIdx) {
        this._swap(new GinTable(this, levelIdx));
    },

    /** Bàn chơi -> sảnh. Xem ghi chú đầu file về việc dựng lại chứ không dùng lại. */
    backToLobby: function () {
        this._swap(new GinLobby(this));
    },

    onExit: function () {
        // Hồ sơ chỉ ghi khi bẩn. Rời scene mà chưa flush là mất coin vừa thắng của
        // ván cuối — CardProfile.js dặn flush ở onExit của MỌI scene game bài.
        CardProfile.flush();
        GinVegas.uninstall();
        this._super();
    }
});
