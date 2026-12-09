/**
 * Spades — SpadesController.js — cửa vào cảnh chơi.
 *
 * Khung màn: NGANG 800x500, cc.ResolutionPolicy.FIXED_HEIGHT. Không đặt ở đây —
 * GUIs.js đã đặt sẵn trước khi chạy scene, dựa vào cờ `portrait` của mục trong
 * GameList. Đặt lại lần nữa trong này là hai chỗ cùng quyết một thứ, và chỗ nào
 * chạy sau thì thắng — kiểu lỗi chỉ lộ ra trên máy thật.
 *
 * Tên `SpadesGameScene` là KHOÁ NỐI VỚI PORTAL (GameList trỏ tới đúng chuỗi
 * này). Đổi tên biến là chạm vào ô game xong màn đen, không log gì.
 *
 * Mở SẢNH trước rồi mới vào bàn, cùng lối với Gin Rummy / Stack / Onet.
 *
 * Về sảnh thì DỰNG LẠI sảnh từ đầu chứ không giữ sẵn một thể hiện cũ: coin vừa
 * thắng và số ván vừa chơi phải hiện đúng ngay khi quay ra, mà sảnh đọc mấy con
 * số đó đúng một lần lúc dựng. Với Spades còn thêm một lý do: nút CONTINUE có
 * hiện hay không phụ thuộc bản lưu, mà bản lưu vừa đổi ngay trong ván vừa rồi.
 *
 * ── ĐỔI LỚP CON, TUYỆT ĐỐI KHÔNG removeAllChildren() (#248) ──────────────
 *
 * Camera mặc định của cc.Scene là một ĐỨA CON của chính scene. Quét sạch con là
 * quét luôn camera, mà Scene::render duyệt cây node theo camera: hết camera thì
 * máy xoá nền xong bỏ qua cả cây. Màn đen thui trong khi node vẫn đủ, vẫn
 * visible, update vẫn chạy, log vẫn ra đều — đúng con bệnh đã ngốn gần một ngày
 * ở 2048 và đã được vá ở Brick Quest, Stack và Gin Rummy.
 */

var SpadesGameScene = cc.Scene.extend({

    onEnter: function () {
        this._super();
        // Nạp atlas bộ bài NGAY, không đợi lúc dựng lá đầu tiên: sảnh có quạt bài
        // trang trí nên nó cần atlas, và nạp ở đây thì cú chạm PLAY không phải
        // gánh thêm một lần giải nén 2048x1024.
        CardAssets.preload();
        TonkUi.preload();          // vo Tongits Go (14/09)
        // 04/11: ao FAMILY REUNION (mat bai, lung, 5 ban, avatar, popup, am thanh) chi song trong scene Spades.
        // Lap SAU preload: anh sdr_* nap luoi khi dung, khong don het vao VRAM luc mo scene.
        if (typeof SpadesReunion !== 'undefined') SpadesReunion.install();
        this._swap(new SpadesLobby(this));
    },

    /** Thay lớp con đang treo. Chỉ gỡ ĐÚNG nó, camera của scene không bị đụng. */
    _swap: function (node) {
        var old = this._content;
        // Gắn lớp mới TRƯỚC rồi mới gỡ lớp cũ: cùng một khung hình nên mắt không
        // bắt được, nhưng cây node không có lúc nào rỗng — lỡ ctor lớp mới ném
        // ngoại lệ thì màn hình vẫn còn lớp cũ chứ không đen.
        this._content = node;
        this.addChild(node);
        if (old && old.getParent()) old.removeFromParent(true);
    },

    /**
     * Sảnh -> bàn chơi.
     *
     * `resume` do SẢNH quyết chứ không để bàn tự dò bản lưu: sảnh vừa hiện nút
     * CONTINUE hay NEW MATCH và người chơi vừa bấm đúng một trong hai, nên bàn
     * phải làm đúng cái vừa bấm. Để bàn tự dò là mở đường cho nút NEW MATCH mở
     * ra một ván cũ.
     *
     * Độ khó cũng truyền thẳng xuống, cùng lý do: nút DE/THUONG/KHO đang sáng ở
     * sảnh phải là độ khó của ván sắp chơi.
     */
    startGame: function (levelIdx, resume) {
        this._swap(new SpadesTable(this, levelIdx, !!resume));
    },

    /** Bàn chơi -> sảnh. Xem ghi chú đầu file về việc dựng lại chứ không dùng lại. */
    backToLobby: function () {
        this._swap(new SpadesLobby(this));
    },

    onExit: function () {
        // Hồ sơ chỉ ghi khi bẩn. Rời scene mà chưa flush là mất coin vừa thắng của
        // ván cuối — CardProfile.js dặn flush ở onExit của MỌI scene game bài.
        CardProfile.flush();
        TonkUi.unload();
        if (typeof SpadesReunion !== 'undefined') SpadesReunion.uninstall();
        this._super();
    }
});
