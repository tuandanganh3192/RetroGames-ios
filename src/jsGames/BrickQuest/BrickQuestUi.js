/**
 * BrickQuestUi.js — bộ chrome UI của Brick Quest, dựng bằng ẢNH THẬT trích từ
 * bản gốc (Bricks Breaker Quest — com.mobirix.swipebrick2), KHÔNG vẽ tay.
 *
 * Vì sao có file này. Trước đây res/BrickQuest/ chỉ có 74 ảnh gạch và bóng —
 * không một cái khung, nút, ngôi sao hay thanh tiến độ nào. Nên mọi bảng của
 * game (bảng thua, chương mới, chọn màn, nhiệm vụ ngày) đều phải vẽ bằng
 * cc.DrawNode: hình chữ nhật bo góc giả, ngôi sao ghép năm tam giác. Trông ra
 * ngay là đồ chắp vá, và trái hẳn yêu cầu "dùng art gốc, không tự vẽ".
 *
 * tools/extract_brickquest_art.py giờ rút thêm 34 ảnh UI + 3 hiệu ứng hạt từ
 * bundle gốc. File này là chỗ DUY NHẤT biết tên file, cỡ thật và bề dày viền của
 * chúng — hệt vai trò GalaxyWingUi.js bên Galaxy Wing, và vì cùng một lý do:
 * mã màn chơi chỉ nên nói "cho tôi một cái khung 300x180", không nên biết rằng
 * cái khung đó tên là bq_ui_popup.png và dày viền 20 px.
 *
 * 9-SLICE VÀ CÁI BẪY KHUNG RỖNG
 * ------------------------------
 * Bài học từ Galaxy Wing (xem đầu GalaxyWingUi.js): khung nào có CỬA SỔ TRONG
 * SUỐT ở giữa thì 9-slice kéo giãn ra là rách viền, vì phần "giữa" bị nhân bản
 * lại chính là cái lỗ. Nên trước khi đưa ảnh nào vào bảng dưới đây, tâm ảnh đã
 * được soi bằng script: popup (21,64,95,255), panel (18,49,73,255), window
 * (21,57,88,255) — cả ba ĐẶC, 9-slice được. star_pill thì tâm trong suốt nên nó
 * khai insets bằng tay, chừa nguyên huy hiệu ngôi sao bên trái.
 *
 * BẢNG NGUỒN (res/BrickQuest/bq_ui_*.png ← bundle gốc)
 *   popup        popup nen        khối bo góc xanh ĐẶC, viền vàng-lơ (bảng chính)
 *   panel        panel nho        khối bo góc xanh đậm 90x90 (nút, ô phụ)
 *   window       khung to         khung dọc 633x787 (bảng lớn)
 *   banner       bang ngang       dải đen viền lơ 720x196 (băng-rôn CHAPTER)
 *   btn_reward   nut thuong       nút tím có sẵn viên hồng ngọc (nhận thưởng)
 *   gauge/_bg    thanh tien do    thanh trắng + rãnh đen (tiến độ mốc gạch)
 *   arrow        mui ten          mũi tên lơ 22x28
 *   coin         hong ngoc        biểu tượng tiền của game (viên ruby)
 *   warning      canh bao         tam giác cảnh báo đỏ
 *   danger_bg    vien do          quầng đỏ phủ toàn màn khi sắp thua
 *   frame_*      khung san        bốn cạnh khung sân chơi
 *   mission_done dau tich         dấu tích xanh (ô điểm danh đã nhận)
 *   dot          cham do          chấm đỏ "có việc chưa nhận"
 *
 * ĐÃ GỠ KHỎI BẢNG: star_pill, stage_0..3, stage_lock, star_on/off, star_small,
 * mission_row, mission_bar(_bg), mission_0..4. Cả mười bốn ảnh đó chỉ phục vụ
 * chế độ LEVEL và nhiệm vụ ngày — hai thứ đã bị gỡ. File ảnh vẫn nằm trong
 * res/BrickQuest (không xoá art gốc), chỉ là không nạp nữa: preload() tải TOÀN
 * BỘ bảng này ngay trước ván đầu tiên, giữ lại là bắt mỗi người chơi tải mười
 * bốn ảnh không bao giờ hiện.
 *
 * HIỆU ỨNG HẠT (bq_fx_*.plist) không nằm ở đây mà ở BQFx bên dưới cùng file:
 * chúng là plist cocos2d nguyên bản của game gốc, cc.ParticleSystem nạp thẳng.
 */

var BQUi = (function () {

    var DIR = 'res/BrickQuest/';

    /**
     * file  tên file trong res/BrickQuest/
     * w, h  cỡ THẬT của ảnh (px) — dùng để tính tỉ lệ co và cap insets
     * b     bề dày viền cho 9-slice; 0 nghĩa là icon, co nguyên cả ảnh
     * ins   insets khai tay [x, y, w, h] của vùng GIỮA, cho ảnh không đối xứng
     */
    var UI = {
        popup:       { file: 'bq_ui_popup.png',       w: 693, h: 370, b: 20 },
        panel:       { file: 'bq_ui_panel.png',       w: 90,  h: 90,  b: 20 },
        window:      { file: 'bq_ui_window.png',      w: 633, h: 787, b: 24 },
        banner:      { file: 'bq_ui_banner.png',      w: 720, h: 196, b: 10 },
        btn_reward:  { file: 'bq_ui_btn_reward.png',  w: 178, h: 98,  b: 20 },

        // Thanh tiến độ. Trước đây chỉ dùng cho chế độ LEVEL ("còn mấy hàng nữa
        // hết map") và lẽ ra bị gỡ theo chế độ đó. Giữ lại vì mốc "NEXT BALL IN
        // n BRICKS" của chế độ vô tận cũng là một tiến độ, mà trước nay nó chỉ
        // có mỗi dòng chữ — một con số đếm ngược thì phải đọc, một thanh chạy
        // thì liếc là biết.
        gauge:       { file: 'bq_ui_gauge.png',       w: 345, h: 26,  b: 13 },
        gauge_bg:    { file: 'bq_ui_gauge_bg.png',    w: 345, h: 26,  b: 13 },

        // ── icon (b = 0: không 9-slice, co nguyên ảnh) ──
        arrow:       { file: 'bq_ui_arrow.png',       w: 22,  h: 28,  b: 0 },
        coin:        { file: 'bq_ui_coin.png',        w: 58,  h: 55,  b: 0 },
        warning:     { file: 'bq_ui_warning.png',     w: 80,  h: 80,  b: 0 },
        dot:         { file: 'bq_ui_dot.png',         w: 21,  h: 21,  b: 0 },
        mission_done:{ file: 'bq_ui_mission_done.png',w: 82,  h: 60,  b: 0 },

        // Icon "xem video". Bản gốc Bricks Breaker Quest KHÔNG có icon này (nút
        // quảng cáo của nó chỉ là chữ trần), nên đây là ảnh mượn NGUYÊN VĂN từ
        // Galaxy Wing: chủ dự án muốn cả bộ game dùng chung đúng một hình video
        // ở mọi nút WATCH AD, để người chơi nhận ra "bấm cái này là xem quảng
        // cáo" mà không phải đọc chữ.
        ad:          { file: 'bq_ui_ad.png',          w: 88,  h: 60,  b: 0 },
        danger_bg:   { file: 'bq_ui_danger_bg.png',   w: 720, h: 919, b: 0 },

        // Viên kim cương. KHÔNG phải ảnh bq_ui_*: đây đúng là viên đồ nhặt được
        // trong bàn (bq_gem.png, 63x63). Dùng chung một hình cho "thứ nhặt trong
        // bàn" và "tiền trong ví" là chủ ý — người chơi nhặt một viên rồi thấy
        // đúng viên đó cộng vào ví ở sảnh thì không cần ai giải thích.
        gem:         { file: 'bq_gem.png',            w: 63,  h: 63,  b: 0 }
    };

    // Bốn cạnh khung sân. Hai cạnh ngang 692x21, hai cạnh dọc 21x887 — đều là
    // dải trơn nên co một chiều là đủ, không cần 9-slice.
    UI.frame_up    = { file: 'bq_ui_frame_up.png',    w: 692, h: 21,  b: 0 };
    UI.frame_down  = { file: 'bq_ui_frame_down.png',  w: 692, h: 21,  b: 0 };
    UI.frame_left  = { file: 'bq_ui_frame_left.png',  w: 21,  h: 887, b: 0 };
    UI.frame_right = { file: 'bq_ui_frame_right.png', w: 21,  h: 887, b: 0 };

    var _ready = false;

    function _paths() {
        var out = [];
        for (var k in UI) if (UI.hasOwnProperty(k)) out.push(DIR + UI[k].file);
        return out;
    }

    // Lớp 9-slice bind ở native nên không tra được bằng grep; dò lúc chạy, y hệt
    // GWUi. Thiếu nó thì rơi về cc.Sprite kéo giãn — viền hơi méo nhưng vẫn HIỆN,
    // không ném lỗi làm trống cả bảng.
    var _S9 = (typeof ccui !== 'undefined' && ccui.Scale9Sprite) ? ccui.Scale9Sprite
            : (typeof cc !== 'undefined' && cc.Scale9Sprite) ? cc.Scale9Sprite
            : null;

    function _slice(key, w, h) {
        var a = UI[key];
        if (_S9) {
            var sp = new _S9(DIR + a.file);
            if (sp.setCapInsets) {
                // ── VÌ SAO PHẢI KẸP VIỀN LẠI ────────────────────────────────
                // Cap inset của Scale9 tính bằng PIXEL ẢNH GỐC và KHÔNG co theo
                // setContentSize. Tấm 'panel' là 90x90 với b=20, nên dù kéo về ô
                // nút cao 44 điểm thì hai mép trên/dưới vẫn ăn đúng 20+20 = 40
                // điểm, chừa lại 4 điểm ruột. Đó chính là cái chủ dự án thấy là
                // "border đè vào text": chữ không đè lên viền, mà viền đã nuốt
                // gần hết ô nút rồi chữ nằm lên trên nó.
                //
                // Kẹp về 30% cạnh ngắn thì ô nào cũng còn ít nhất 40% ruột phẳng
                // để đặt chữ. Panel và window to không đổi gì vì 30% của chúng
                // vẫn lớn hơn b; chỉ ô thấp mới bị kẹp — đúng chỗ đang hỏng.
                var b = a.b;
                if (!a.ins) {
                    var lim = Math.floor(Math.min(w, h) * 0.30);
                    if (lim < b) b = Math.max(1, lim);
                }
                sp.setCapInsets(a.ins
                    ? cc.rect(a.ins[0], a.ins[1], a.ins[2], a.ins[3])
                    : cc.rect(b, b, a.w - 2 * b, a.h - 2 * b));
            }
            sp.setContentSize(cc.size(w, h));
            return sp;
        }
        var fb = new cc.Sprite(DIR + a.file);
        fb.setScaleX(a.w > 0 ? w / a.w : 1);
        fb.setScaleY(a.h > 0 ? h / a.h : 1);
        return fb;
    }

    /**
     * Cùng ảnh khung, nhưng VIỀN MỎNG ĐI k lần.
     *
     * ── VÌ SAO CẦN ─────────────────────────────────────────────────────
     * Bề dày viền của Scale9 KHÔNG co theo setContentSize: bốn góc luôn được vẽ
     * đúng `b` pixel của ảnh gốc, nên ô nào — nút BACK cao 41 hay thẻ booster cao
     * 120 — cũng đeo đúng một đường viền dày bằng nhau. Đó là lời chê "border các
     * nút vẫn dày" của cả sảnh.
     *
     * Hạ cap insets KHÔNG chữa được: hạ insets là kéo chính nét viền vào vùng bị
     * giãn, nét không mỏng đi mà chỉ bị bè ra và nhoè.
     *
     * Cách duy nhất giữ ĐÚNG ảnh gốc mà viền vẫn mỏng: dựng tấm 9-slice TO GẤP
     * 1/k lần rồi setScale(k) cho cả node. Nét viền, bán kính bo góc và quầng
     * sáng cùng co một tỉ lệ nên hình dạng không đổi, chỉ mảnh đi.
     *
     * ĐÂY KHÔNG PHẢI cái bẫy "kéo giãn phi tỉ lệ" từng làm nút thành viên con
     * nhộng: bẫy đó là setScaleX ≠ setScaleY trên một ảnh cao hơn rộng, còn ở
     * đây là MỘT hệ số duy nhất cho cả hai trục, đặt lên một tấm 9-slice đã có
     * sẵn đúng bề ngoài w×h.
     *
     * Node được bên gọi đặt anchor (0,0) nên góc dưới-trái đứng yên qua phép co;
     * bề ngoài vẫn đúng w×h, bên gọi không phải bù trừ gì.
     *
     * Máy không có lớp Scale9 (nhánh dự phòng cc.Sprite) thì trả về tấm thường:
     * nhánh đó đã dùng setScaleX/setScaleY để co, setScale đè lên là hỏng hẳn.
     */
    function _sliceThin(key, w, h, k) {
        if (!_S9 || !(k > 0) || k >= 1) return _slice(key, w, h);
        var sp = _slice(key, w / k, h / k);
        sp.setScale(k);
        return sp;
    }

    /** Icon nguyên ảnh, co về bề ngang `size` (giữ tỉ lệ). */
    function _icon(key, size) {
        var a = UI[key];
        var sp = new cc.Sprite(DIR + a.file);
        if (size > 0 && a.w > 0) sp.setScale(size / a.w);
        return sp;
    }

    /**
     * Cụm "icon + chữ" căn giữa quanh (cx, cy).
     *
     * Trả về một cc.Node bọc ngoài chứ không phải cái nhãn: bên gọi addChild rồi
     * quên đi, đổi chỗ thì tác động lên cả cụm, hai món bên trong không bao giờ
     * trôi khỏi nhau.
     *
     * Bề ngang icon tính theo CỠ CHỮ (kw lần) chứ không theo bề ngang nút: cùng
     * một nút có thể mang chữ 12 hay 20, mà icon phải cao xấp xỉ chữ mới không
     * ra "chữ bé cạnh cái tem to".
     */
    function _iconLabel(key, kw, text, font, fontSize, cx, cy, color) {
        var holder = new cc.Node();
        holder.setPosition(cx, cy);

        var t = new ccui.Text(text, font, fontSize);
        t.setAnchorPoint(cc.p(0, 0.5));
        if (color) t.setColor(color);

        var iw  = Math.round(fontSize * kw);
        var gap = Math.round(fontSize * 0.38);
        var ic  = _icon(key, iw);
        ic.setAnchorPoint(cc.p(0.5, 0.5));

        var total = iw + gap + t.getContentSize().width;
        ic.setPosition(-total / 2 + iw / 2, 0);
        t.setPosition(-total / 2 + iw + gap, 0);

        holder.addChild(ic, 1);
        holder.addChild(t, 1);
        holder.bqText = t;      // bên gọi muốn đổi chữ sau thì có sẵn
        holder.bqIcon = ic;
        return holder;
    }

    return {
        preload: function (cb) {
            if (_ready) { if (cb) cb(); return; }
            cc.loader.load(_paths(), function () { _ready = true; if (cb) cb(); });
        },
        isReady: function () { return _ready; },

        /** Cỡ thật của một ảnh, cho bên gọi tự tính bố cục. */
        size: function (key) {
            var a = UI[key];
            return a ? cc.size(a.w, a.h) : cc.size(0, 0);
        },

        // ── khung ──────────────────────────────────────────────────────
        popup:      function (w, h) { return _slice('popup', w, h); },
        panel:      function (w, h) { return _slice('panel', w, h); },
        window:     function (w, h) { return _slice('window', w, h); },
        banner:     function (w, h) { return _slice('banner', w, h); },
        btnReward:  function (w, h) { return _slice('btn_reward', w, h); },

        /** Nút thường: dùng lại khối bo góc đặc 90x90, co bao nhiêu cũng mượt. */
        button:     function (w, h) { return _slice('panel', w, h); },

        /**
         * Khung/nút VIỀN MỎNG — xem _sliceThin ở trên.
         *
         * `k` là hệ số co: 0,5 nghĩa là viền (và bán kính bo góc) mỏng đi một
         * nửa so với panel()/button() cùng cỡ. Bề ngoài vẫn đúng w×h.
         *
         * Sảnh dùng hàm này cho MỌI khung của nó; bảng trong ván và popup vẫn
         * dùng panel()/button() vì ở đó khung là thứ ngăn nội dung với nền game
         * đang chạy, cần nặng nét hơn.
         */
        panelThin:  function (w, h, k) { return _sliceThin('panel', w, h, k); },

        gauge:      function (w, h) { return _slice('gauge', w, h); },
        gaugeBg:    function (w, h) { return _slice('gauge_bg', w, h); },

        // ── icon ───────────────────────────────────────────────────────
        arrow:      function (size) { return _icon('arrow', size); },
        coin:       function (size) { return _icon('coin', size); },
        gem:        function (size) { return _icon('gem', size); },
        warning:    function (size) { return _icon('warning', size); },
        dot:        function (size) { return _icon('dot', size); },
        check:      function (size) { return _icon('mission_done', size); },
        dangerBg:   function (size) { return _icon('danger_bg', size); },
        frame:      function (side, size) { return _icon('frame_' + side, size); },

        /**
         * Icon "xem video" — cuộn phim + tam giác PLAY.
         *
         * `size` là BỀ NGANG mong muốn; ảnh 88x60 nên cao ra ≈ size*0.68. Đặt
         * cạnh chữ thì lấy size ≈ 1.5 lần cỡ chữ là cân mắt.
         */
        adIcon: function (size) { return _icon('ad', size); },

        /**
         * Cụm "icon video + chữ", cả cụm căn giữa quanh (cx, cy) của node cha.
         *
         * Công thức căn chép đúng GWUi.adLabel chứ không tự đặt lại: hai game
         * nằm chung một máy, nút WATCH AD lệch nhau vài pixel là mắt thấy ngay
         * là hai game do hai đội khác nhau làm.
         */
        adLabel: function (text, font, fontSize, cx, cy, color) {
            return _iconLabel('ad', 1.5, text, font, fontSize, cx, cy, color);
        },

        /**
         * Cụm "đồng xu + chữ", cùng cách căn với adLabel.
         *
         * Có riêng hàm này vì trước đây mỗi chỗ hiện giá tiền lại tự đặt xu ở
         * một offset đoán bằng tay rồi đẩy chữ lệch phải một hằng số — đó chính
         * là "border đè vào text" mà chủ dự án thấy: chữ bị đẩy sát mép nút. Căn
         * cả CỤM vào tâm nút thì không bao giờ có chuyện đó, dù số dài hay ngắn.
         */
        coinLabel: function (text, font, fontSize, cx, cy, color) {
            return _iconLabel('coin', 1.15, text, font, fontSize, cx, cy, color);
        },

        /** Cụm "kim cương + chữ". Cùng cách căn với coinLabel, đổi mỗi cái icon. */
        gemLabel: function (text, font, fontSize, cx, cy, color) {
            return _iconLabel('gem', 1.15, text, font, fontSize, cx, cy, color);
        }
    };
})();


/**
 * BQFx — hiệu ứng hạt gốc.
 *
 * Ba file bq_fx_*.plist là plist cocos2d NGUYÊN BẢN của game gốc, không sửa gì
 * ngoài khoá textureFileName (xem tools/extract_brickquest_art.py). Nên cú nổ ở
 * đây là đúng cú nổ của bản gốc, không phải hàng nhái bằng DrawNode.
 *
 * Vì sao chỉ có ba: bản gốc còn effect_plist_blockbreak / reblockbreak, nhưng hai
 * file đó KHÔNG mang textureFileName lẫn textureImageData — bản gốc nạp texture
 * cho chúng từ mã C++. Không có texture thì cocos2d dựng ra hệ hạt vô hình, nên
 * chúng bị loại thẳng chứ không đưa vào rồi thắc mắc sao không thấy gì.
 *
 * cc.ParticleSystem CÓ trong JSB build này (đã soi jsb_cocos2dx_auto.cpp và
 * jsb_create_apis.js) — không phải đoán, vì đoán sai kiểu này thì release im
 * lặng chứ không báo, hệt vụ drawSolidPoly.
 */
var BQFx = {

    STAR:  'res/BrickQuest/bq_fx_starbust.plist',   // chùm sao bung (mốc, qua màn)
    FIRE:  'res/BrickQuest/bq_fx_boomfire.plist',   // lửa nổ (bom, laser)
    BREAK: 'res/BrickQuest/bq_fx_break.plist',      // mảnh gạch vỡ

    /**
     * Bắn một cụm hạt tại (x, y) trong `parent` rồi tự dọn.
     *
     * setAutoRemoveOnFinish là thứ giữ cho cảnh không phình: mỗi cú nổ là một
     * node mới, mà một ván có hàng trăm cú. Không có nó thì node chết vẫn nằm
     * trong cây cho tới lúc rời cảnh.
     *
     * Bọc try/catch vì đây là trang trí thuần: một plist tải thiếu (phần CDN về
     * dở dang) không được phép làm sập lượt chơi đang diễn ra.
     */
    burst: function (parent, file, x, y, z, scale) {
        if (!parent) return null;
        try {
            var ps = new cc.ParticleSystem(file);
            if (!ps) return null;
            ps.setPosition(x, y);
            if (scale && scale !== 1 && ps.setScale) ps.setScale(scale);
            ps.setAutoRemoveOnFinish(true);
            // Hệ hạt của bản gốc chạy vô hạn (duration -1) ở vài file; ép nó thành
            // một cú bung ngắn thì mới dùng làm hiệu ứng tức thời được.
            if (ps.getDuration && ps.getDuration() < 0) ps.setDuration(0.4);
            parent.addChild(ps, z || 0);
            return ps;
        } catch (e) {
            cc.log('BQFx: khong dung duoc ' + file + ' - ' + e);
            return null;
        }
    }
};
