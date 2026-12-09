/**
 * GalaxyWingUi.js — bộ chrome UI của SẢNH, dựng bằng ẢNH THẬT trích từ game gốc
 * (Galaxiga), KHÔNG vẽ tay bằng DrawNode.
 *
 * Vì sao tách file: sảnh/điểm danh/trang bị đều cần cùng một bộ khung + nút + coin.
 * Gom về một chỗ để ba màn nhìn đồng bộ và đổi bộ art chỉ sửa một nơi.
 *
 * Nguồn ảnh (res/GalaxyWing/ui_*.png), lấy từ bundle UI của Galaxiga:
 *   ui_panel        Khunginfo_mb2       khối bo góc XANH đặc (panel/dialog nền)
 *   ui_panel_dark   Khunginfo_mb_Xanhdam khối bo góc XANH ĐẬM đặc (hàng/ô phụ)
 *   ui_pill         Khung_pts           pill viền bo (ví coin, nhãn)
 *   ui_reward_cell  khung phan thuong   ô thưởng điểm danh (dọc, nhỏ)
 *
 * Ba khung "Khung_xanh/xam/vang" cũ bị loại: chúng là WIDGET dựng sẵn có cửa sổ
 * trong suốt ở giữa, 9-slice kéo giãn ra là rách viền. Thay bằng khối bo góc ĐẶC,
 * lấp đầy phẳng nên co bao nhiêu cũng mượt.
 *   ui_btn_play     btn_play2       tấm nút lớn cam (PLAY)
 *   ui_btn_green    BT_Xanhla       nút xanh lá (CLAIM/xác nhận)
 *   ui_btn_blue     BT_Xanh         nút xanh dương (phụ)
 *   ui_btn_gold     BT_Vang         nút vàng (xem quảng cáo x2)
 *   ui_btn_gray     BT_Xam          nút xám (khoá/không dùng được)
 *   ui_btn_back     btn_back        nút quay lại (icon vuông)
 *   ui_coin         Battle_coin     đồng xu
 *
 * 9-slice: mỗi khung/nút khai bề ngang thật + bề dày viền, factory tự dựng
 * ccui.Scale9Sprite với capInsets đúng để co không méo viền. Icon (coin, back)
 * thì scale nguyên cả ảnh.
 */

var GWUi = (function () {

    var DIR = 'res/GalaxyWing/';

    // file -> { w,h: cỡ thật, b: bề dày viền cho 9-slice (0 = icon, không 9-slice) }
    var UI = {
        panel:       { file: 'ui_panel.png',       w: 36,  h: 40,  b: 12 },
        panel_dark:  { file: 'ui_panel_dark.png',  w: 48,  h: 43,  b: 14 },
        pill:        { file: 'ui_pill.png',        w: 133, h: 35,  b: 16 },
        reward:      { file: 'ui_reward_cell.png', w: 26,  h: 54,  b: 10 },
        btn_play:    { file: 'ui_btn_play.png',     w: 408, h: 156, b: 46 },
        btn_green:   { file: 'ui_btn_green.png',    w: 33,  h: 35,  b: 14 },
        btn_blue:    { file: 'ui_btn_blue.png',     w: 33,  h: 35,  b: 14 },
        btn_gold:    { file: 'ui_btn_gold.png',     w: 33,  h: 35,  b: 14 },
        btn_gray:    { file: 'ui_btn_gray.png',     w: 33,  h: 35,  b: 14 },
        back:        { file: 'ui_btn_back.png',     w: 78,  h: 78,  b: 0 },
        coin:        { file: 'ui_coin.png',         w: 102, h: 102, b: 0 },
        ad:          { file: 'ui_ad.png',           w: 88,  h: 60,  b: 0 }
    };

    var _ready = false;

    function _paths() {
        var out = [];
        for (var k in UI) if (UI.hasOwnProperty(k)) out.push(DIR + UI[k].file);
        return out;
    }

    // Lớp 9-slice của engine. Bản JSB này bind ở native nên không tra được bằng
    // grep; dò lúc chạy. ccui.Scale9Sprite là chuẩn cocos2d-js 3.x (ccui.Button
    // dùng nó bên trong), cc.Scale9Sprite là tên cũ. Có cái nào dùng cái đó.
    var _S9 = (typeof ccui !== 'undefined' && ccui.Scale9Sprite) ? ccui.Scale9Sprite
            : (typeof cc !== 'undefined' && cc.Scale9Sprite) ? cc.Scale9Sprite
            : null;

    /**
     * Dựng một khung/nút 9-slice, co đúng cỡ w×h mà không méo viền.
     *
     * Nếu engine không có lớp 9-slice (đề phòng như vụ drawSolidPoly), rơi về
     * cc.Sprite co bằng setScale — viền hơi méo nhưng vẫn HIỆN, không ném lỗi
     * làm trống cả sảnh.
     */
    function _slice(key, w, h) {
        var a = UI[key], b = a.b;
        if (_S9) {
            var sp = new _S9(DIR + a.file);
            if (sp.setCapInsets) sp.setCapInsets(cc.rect(b, b, a.w - 2 * b, a.h - 2 * b));
            sp.setContentSize(cc.size(w, h));
            return sp;
        }
        var fb = new cc.Sprite(DIR + a.file);
        fb.setScaleX(a.w > 0 ? w / a.w : 1);
        fb.setScaleY(a.h > 0 ? h / a.h : 1);
        return fb;
    }

    /** Icon nguyên ảnh, co về bề ngang `size` (giữ tỉ lệ). */
    function _icon(key, size) {
        var a = UI[key];
        var sp = new cc.Sprite(DIR + a.file);
        var s = a.w > 0 ? size / a.w : 1;
        sp.setScale(s);
        return sp;
    }

    return {
        preload: function (cb) {
            if (_ready) { if (cb) cb(); return; }
            cc.loader.load(_paths(), function () { _ready = true; if (cb) cb(); });
        },
        isReady: function () { return _ready; },

        // ── khung ──────────────────────────────────────────────────────
        panel:     function (w, h) { return _slice('panel', w, h); },
        panelDark: function (w, h) { return _slice('panel_dark', w, h); },
        pill:      function (w, h) { return _slice('pill', w, h); },
        reward:    function (w, h) { return _slice('reward', w, h); },

        // ── nút (trả về Scale9Sprite, bên gọi tự gắn nhãn + hit-rect) ───
        btnPlay:  function (w, h) { return _slice('btn_play', w, h); },
        btnGreen: function (w, h) { return _slice('btn_green', w, h); },
        btnBlue:  function (w, h) { return _slice('btn_blue', w, h); },
        btnGold:  function (w, h) { return _slice('btn_gold', w, h); },
        btnGray:  function (w, h) { return _slice('btn_gray', w, h); },

        // ── icon ───────────────────────────────────────────────────────
        coin: function (size) { return _icon('coin', size); },
        back: function (size) { return _icon('back', size); },

        /**
         * Icon "xem video": cuộn phim + tam giác PLAY, đúng hình mà cả làng
         * game casual dùng cho nút thưởng quảng cáo.
         *
         * `size` là BỀ NGANG mong muốn; ảnh 88x60 nên chiều cao ra ≈ size*0.68.
         * Đặt cạnh chữ thì lấy size ≈ 1.4 lần cỡ chữ là cân mắt.
         */
        adIcon: function (size) { return _icon('ad', size); },

        /**
         * Cụm "icon video + chữ", cả cụm căn giữa quanh (cx, cy) của node cha.
         *
         * Trả về một cc.Node bọc ngoài chứ không phải cái nhãn: bên gọi cứ
         * addChild rồi quên đi, đổi cỡ/đổi chỗ thì tác động lên cụm, hai món
         * bên trong không bao giờ trôi khỏi nhau.
         *
         * Vì sao phải căn tay chứ không xếp bằng ccui.Layout: mọi màn Galaxy
         * Wing đều tự tính toạ độ tuyệt đối rồi addChild thẳng, chen một cây
         * layout vào giữa là hai hệ toạ độ đá nhau.
         *
         * KHÔNG bù quang học chiều dọc: bù đó chỉ đúng cho font_8bit (xem
         * UIUtils.setOpticalCenter), còn Galaxy Wing chạy Orbitron — tâm hộp
         * đã trùng tâm nét chữ, bù thêm là chữ đội lên khỏi icon.
         */
        adLabel: function (text, font, fontSize, cx, cy, color) {
            var holder = new cc.Node();
            holder.setPosition(cx, cy);

            var t = new ccui.Text(text, font, fontSize);
            t.setAnchorPoint(cc.p(0, 0.5));
            if (color) t.setColor(color);

            var iw  = Math.round(fontSize * 1.5);
            var gap = Math.round(fontSize * 0.38);
            var ic  = _icon('ad', iw);
            ic.setAnchorPoint(cc.p(0.5, 0.5));

            var total = iw + gap + t.getContentSize().width;
            ic.setPosition(-total / 2 + iw / 2, 0);
            t.setPosition(-total / 2 + iw + gap, 0);

            holder.addChild(ic, 1);
            holder.addChild(t, 1);
            holder.gwText = t;      // bên gọi muốn đổi chữ sau thì có sẵn
            holder.gwIcon = ic;
            return holder;
        }
    };
})();
