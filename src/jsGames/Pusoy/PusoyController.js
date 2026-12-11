/**
 * Pusoy - PusoyController.js - cửa vào cảnh chơi.
 *
 * Khung màn: NGANG 800x500, `cc.ResolutionPolicy.FIXED_HEIGHT`. KHÔNG đặt ở đây -
 * `GUIs.js` đã đặt sẵn trước khi chạy scene, dựa vào cờ `portrait` của mục trong
 * `GameList`. Đặt lại lần nữa trong này là hai chỗ cùng quyết một thứ, và chỗ nào
 * chạy sau thì thắng - kiểu lỗi chỉ lòi ra trên máy thật.
 *
 * Tên `PusoyGameScene` là KHOÁ NỐI VỚI PORTAL: chuỗi này phải giống y hệt ở BA
 * chỗ - `scene` của mục trong `cdn-parts.json`, trường `scene` của mục trong
 * `GameList.js`, và một `case` trong `GUIs.js._runJSScene`. Lệch một chữ là chạm
 * vào ô game xong màn đen, không log gì.
 *
 * -- BA MÀN, KHÔNG PHẢI MỘT MÀN BA TRẠNG THÁI -------------------------------
 *
 *   PusoyLobby      chọn cấp bot, số ghế, công tắc luật
 *   PusoyTable      MOT ban: chia bai -> xep (bang phu) -> ngua tung tang
 *
 * (12/09) Hai man ArrangeUI / RevealUI cu da gop lai theo anh tham khao Tongits
 * Go: chia bai xong moi mo bang xep, dem nguoc 30 s, roi ngua tung tang ngay
 * tren ban.
 *
 * -- ĐỔI LỚP CON, TUYỆT ĐỐI KHÔNG removeAllChildren() (#248) ----------------
 *
 * Camera mặc định của `cc.Scene` là một ĐỨA CON của chính scene. Quét sạch con là
 * quét luôn camera, mà `Scene::render` duyệt cây node theo camera: hết camera thì
 * máy xoá nền xong bỏ qua cả cây. Màn đen thui trong khi node vẫn đủ, vẫn
 * `visible`, `update` vẫn chạy, log vẫn ra đều - đúng con bệnh đã ngốn gần một
 * ngày ở 2048.
 */

var PusoyGameScene = cc.Scene.extend({

    onEnter: function () {
        this._super();
        // Nạp atlas bộ bài NGAY, không đợi lúc dựng lá đầu tiên: sảnh có quạt bài
        // trang trí nên nó cần atlas, và nạp ở đây thì cú chạm PLAY không phải
        // gánh thêm một lần giải nén 2048x1024.
        CardAssets.preload();
        // Bo art Tongits Go (res/Tonk) + art rieng Pusoy (res/Pusoy): nap MOT
        // lan o day cho ca sanh lan ban.
        TonkUi.addImages('res/Pusoy/', PusoyTable.ART);
        TonkUi.preload();
        // 03/11: ao PHARAOH'S GOLD (mat bai, lung, 5 ban, avatar, popup) chi song trong scene Pusoy.
        // Lap SAU preload: anh pp_* nap luoi khi dung, khong don het vao VRAM luc mo scene.
        PusoyPharaoh.install();

        // Điểm phiên sống trong SCENE, không trong layer: hai màn thay nhau liên
        // tục nên cất ở layer là mất sổ sau mỗi ván.
        this.session = { hands: 0, net: [0, 0, 0, 0], matchNet: [0, 0, 0, 0] };
        this.lastAdMs = 0;
        this.opts = null;

        cc.log('PUSOY: scene mo, do kho luu = ' + CardProfile.botLevel('pusoy'));
        this._swap(new PusoyLobby(this));
    },

    /** Thay lớp con đang treo. Chỉ gỡ ĐÚNG nó, camera của scene không bị đụng. */
    _swap: function (node) {
        var old = this._content;
        // Nạp lớp mới TRƯỚC rồi mới gỡ lớp cũ: cùng một khung hình nên mắt không
        // bắt được, nhưng cây node không có lúc nào rỗng - lỡ ctor lớp mới ném
        // ngoại lệ thì màn hình vẫn còn lớp cũ chứ không đen.
        this._content = node;
        this.addChild(node);
        if (old && old.getParent()) old.removeFromParent(true);
    },

    /**
     * Sảnh -> ván đầu tiên.
     *
     * `opts` = { level, rules }. Truyền THẲNG từ sảnh xuống chứ không để bàn tự
     * đọc `CardProfile` lại: người chơi vừa bấm mấy nút đó và đang nhìn chúng
     * sáng, nên con số ở bàn phải là đúng con số đó.
     */
    startGame: function (opts) {
        this.opts = opts || {};
        if (!this.opts.rules) this.opts.rules = PusoyDefs.RULES;
        if (!this.opts.level) this.opts.level = 'NORMAL';

        // Phiên mới = sổ mới. Một phiên là chuỗi ván liên tiếp giữa hai lần vào
        // sảnh; đó là đơn vị mà nhãn "BEST SESSION" trong bảng STATS đếm.
        this.session = { hands: 0, net: [0, 0, 0, 0], matchNet: [0, 0, 0, 0] };

        // Ba đối thủ của CẢ PHIÊN: bốc một lần ở đây, màn xếp bài đọc lại. Bốc
        // theo ván là mỗi ván một bộ tên mới, đọc như ngồi lại bàn khác.
        this.tableSeed = (Date.now() & 0x7fffffff) | 1;
        this.personas = null;
        // Vao ban tu sanh = ngoi ban moi -> ghe trong quay tim nguoi lai (PusoyTable._newHand).
        this._mmDone = false;

        this.restoreSession();
        this.newHand();
    },

    /**
     * Đọc lại điểm phiên dở từ hồ sơ.
     *
     * Người chơi bấm home giữa ván thứ 12 rồi quay lại: mất ván đang xếp là chấp
     * nhận được (bài chưa nộp thì chưa có gì để giữ), nhưng mất 11 ván điểm đã
     * ghi thì không - đó là thứ họ nhớ.
     */
    restoreSession: function () {
        try {
            var d = CardProfile.data();
            var s = d.pusoy && d.pusoy.session;
            // Chan so rac (12/09 thay 8667 van / net 14000 don vi trong ho so):
            // phien that khong bao gio qua vai tram van.
            if (s && s.net && s.net.length === 4 && (s.hands | 0) > 0 && (s.hands | 0) < 500 &&
                Math.abs(s.net[0] | 0) < 5000) {
                this.session = { hands: s.hands | 0, net: s.net.slice(),
                                 matchNet: (s.matchNet && s.matchNet.length === 4) ? s.matchNet.slice() : [0, 0, 0, 0] };
                cc.log('PUSOY: noi lai phien, ' + this.session.hands + ' van');
            }
        } catch (e) {
            cc.log('PUSOY: doc phien loi - ' + e);
        }
    },

    /**
     * Ghi sổ một ván ĐÃ CHẤM: cộng vào phiên và cộng vào thống kê vĩnh viễn.
     *
     * Thống kê Pusoy trong `CardProfile` có hình dạng RIÊNG và đã khai sẵn ở đó:
     * `{ played, netUnits, bestHand, scoops }` - KHÔNG có `won`, vì Pusoy không có
     * "thắng ván" (§1.5): bốn người so đôi một, ai cũng có thể vừa ăn của người
     * này vừa trả cho người kia. Đo bằng ĐƠN VỊ RÒNG CỘNG DỒN.
     */
    noteHand: function (res) {
        var s;
        this.session.hands++;
        cc.log('PUSOY: noteHand -> hands=' + this.session.hands + ' net=' + this.session.net.join(','));
        // 15/09: so RIENG cua tran 4 van (PusoyDefs.HANDS_PER_MATCH) - van dau
        // tran thi xoa. `net` van la ca phien (nhan BEST SESSION trong STATS).
        if ((this.session.hands - 1) % PusoyDefs.HANDS_PER_MATCH === 0) this.session.matchNet = [0, 0, 0, 0];
        for (s = 0; s < this.session.net.length; s++) {
            this.session.net[s] += (res.net[s] || 0);
            this.session.matchNet[s] += (res.net[s] || 0);
        }
        try {
            var d = CardProfile.data();
            if (!d.pusoy) d.pusoy = {};
            d.pusoy.session = { hands: this.session.hands, net: this.session.net.slice(),
                                matchNet: this.session.matchNet.slice() };

            var st = CardProfile.stats('pusoy');
            st.played = (st.played | 0) + 1;
            st.netUnits = (st.netUnits | 0) + (res.net[0] || 0);
            if (res.net[0] > (st.bestHand | 0)) st.bestHand = res.net[0];
            st.scoops = (st.scoops | 0) + (res.scoop[0] | 0);
            CardProfile.touch();
        } catch (e) {
            cc.log('PUSOY: ghi phien loi - ' + e);
        }
    },

    /** Van moi: mot ban PusoyTable lo tron chia - xep - ngua (12/09). */
    newHand: function () {
        // Chan goi don: hai nguon (dem nguoc + nut) cung goi trong mot nhip la
        // hai ban chong nhau. Ghi stack de soi neu con lap (12/09: nhay 8000 van).
        var now = Date.now();
        if (this._lastNewMs && now - this._lastNewMs < 1500) {
            cc.log('PUSOY: newHand goi don, bo qua - ' + new Error().stack);
            return;
        }
        this._lastNewMs = now;
        cc.log('PUSOY: van moi #' + (this.session.hands + 1));
        this._swap(new PusoyTable(this));
    },

    /**
     * Về sảnh. Đóng sổ phiên: lần sau vào bàn là đếm lại từ ván 1.
     *
     * Không giữ phiên qua sảnh vì sảnh là chỗ đổi cấp bot và đổi luật - một phiên
     * nửa chơi HARD nửa chơi EASY thì con số "BEST SESSION" không còn nghĩa gì.
     */
    backToLobby: function () {
        try {
            var d = CardProfile.data();
            if (d.pusoy) d.pusoy.session = null;
            CardProfile.touch();
        } catch (e) {
            cc.log('PUSOY: dong phien loi - ' + e);
        }
        this.session = { hands: 0, net: [0, 0, 0, 0], matchNet: [0, 0, 0, 0] };
        this._swap(new PusoyLobby(this));
    },

    onExit: function () {
        // Hồ sơ chỉ ghi khi bẩn. Rời scene mà chưa flush là mất coin vừa thắng của
        // ván cuối - CardProfile.js dặn flush ở onExit của MỌI scene game bài.
        CardProfile.flush();
        // Tra VRAM cua bo art Tongits Go khi roi scene (nhu TonkController).
        TonkUi.unload();
        PusoyPharaoh.uninstall();
        this._super();
    }
});
