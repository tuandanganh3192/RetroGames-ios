/**
 * Game2048Tutorial.js — ba trang hướng dẫn, hiện đúng LẦN ĐẦU bấm chơi.
 *
 * Nội dung ba trang nằm ở G2_TUT_PAGES (Game2048Defs.js), file này chỉ lo dựng hình.
 * Tách như vậy vì trang 3 là trang tự nghĩ đang chờ chủ dự án duyệt — sửa lời hay đổi
 * hẳn bài học thì chỉ động vào bảng dữ liệu, không phải mò trong code vẽ.
 *
 * ══ VÌ SAO LÀ MỘT LAYER CHỨ KHÔNG PHẢI MỘT SCENE ═══════════════════════════
 *
 * Tutorial bật ra từ sảnh và trả về sảnh. Làm scene riêng thì phải runScene hai lần,
 * mà mỗi lần runScene là sảnh bị huỷ rồi dựng lại — người chơi thấy màn hình giật một
 * nhịp giữa lúc đang đọc. Là layer chồng lên sảnh thì sảnh vẫn nguyên ở dưới, đóng
 * tutorial là thấy lại đúng ô mình vừa chọn.
 *
 * ══ NUỐT CHẠM ══════════════════════════════════════════════════════════════
 *
 * Listener dùng TOUCH_ONE_BY_ONE với setSwallowTouches(true) và onTouchBegan luôn trả
 * true. Bắt buộc: sảnh nằm ngay dưới và listener của nó vẫn sống; không nuốt thì một
 * cú chạm để sang trang cũng đồng thời bấm trúng nút Play của sảnh và game vào thẳng
 * màn chơi giữa lúc đang đọc trang 1.
 */

var Game2048Tutorial = cc.Layer.extend({

    /** @param onDone gọi khi đóng (dù là xem hết hay bấm SKIP). */
    ctor: function (onDone) {
        this._super();

        var ws = cc.director.getWinSize();
        this._W = ws.width;
        this._H = ws.height;
        this._onDone = onDone || null;
        this._idx = 0;
        this._page = null;

        // Nền đục kín màn: tutorial phải che hẳn sảnh, thấy lờ mờ bàn cờ sảnh phía sau
        // là mắt không biết nhìn bàn cờ nào.
        var bg = new cc.DrawNode();
        g2FillRect(bg, 0, 0, this._W, this._H, G2_C.tutBg);
        g2DrawGrain(bg, this._W, this._H, G2_C.grain);
        this.addChild(bg, 0);

        this._buildPage();
        this._setupInput();
        return true;
    },

    _text: function (parent, str, size, col, x, y, ax) {
        var t = new ccui.Text(str, G2_FONT, size);
        t.setAnchorPoint(cc.p(ax === undefined ? 0.5 : ax, 0.5));
        t.setPosition(x, y);
        t.setColor(g2c(col));
        parent.addChild(t, 3);
        return t;
    },

    // ══ DỰNG MỘT TRANG ═════════════════════════════════════════════════

    /**
     * Xoá sạch rồi dựng lại toàn bộ trang.
     *
     * Không cố "cập nhật tại chỗ": ba trang khác nhau cả số ô, số mũi tên lẫn số dòng
     * tiêu đề, nên đường cập nhật tại chỗ sẽ là một mớ ẩn/hiện và chỉ cần sót một node
     * là trang sau dính mũi tên của trang trước. Ba trang tổng cộng dựng đúng ba lần
     * trong cả đời một lần cài app — không có gì để tiết kiệm ở đây.
     */
    _buildPage: function () {
        if (this._page) { this._page.removeFromParent(true); this._page = null; }

        var page = new cc.Node();
        this.addChild(page, 5);
        this._page = page;

        var dn = new cc.DrawNode();
        page.addChild(dn, 0);

        var W = this._W, H = this._H;
        var p = G2_TUT_PAGES[this._idx];
        var i, r, c;

        // ── Tiêu đề ────────────────────────────────────────────────────
        // Tự tách dòng theo '\n' và dựng mỗi dòng một ccui.Text thay vì thả cả chuỗi
        // nhiều dòng vào một Text: bản JSB canh dòng của Label không đều, dòng hai bị
        // hụt và cả khối tiêu đề nhìn như bị lệch.
        var lines = ('' + p.title).split('\n');
        var lh = 34, titleTop = H - 78;
        for (i = 0; i < lines.length; i++) {
            this._text(page, lines[i], 25, G2_C.tutTitle, W / 2, titleTop - i * lh);
        }
        var titleBot = titleTop - (lines.length - 1) * lh - 26;

        // ── Bàn minh hoạ ───────────────────────────────────────────────
        // Chừa 160 điểm bề ngang: 80 mỗi bên. Lề trái ấy là chỗ đứng của nhãn "Wall"
        // (ảnh gốc đặt nó NGOÀI mép bàn, không phải trong ô), lề phải giữ cho bàn vẫn
        // nằm giữa màn.
        var bandTop = titleBot - 26;
        var bandBot = 168;                       // trên nút NEXT và ba chấm phân trang
        var size = Math.min(W - 160, bandTop - bandBot, 340);
        if (size < 140) size = 140;              // đáy chống: khung ngang 800x500
        var bx = Math.round((W - size) / 2);
        var by = Math.round(bandBot + (bandTop - bandBot - size) / 2);
        if (by < 96) by = 96;

        var geo = g2DrawMiniBoard(dn, bx, by, size, p.n, p.cells, {
            host: page,
            wallCol: p.wallCol,
            // Khe rộng gấp ba bàn thật: dấu cộng và dấu bằng phải nằm LỌT trong khe
            // giữa hai ô. Để khe mặc định (1.8% bề ngang, cỡ 6 điểm) thì hai icon ấy
            // phủ gần kín hai ô hai bên và không còn đọc được số nào.
            gapRatio: 0.062
        });
        var cell = geo.cell, gap = geo.gap, pad = geo.pad;
        var cx = function (col) { return bx + pad + col * (cell + gap); };
        var cy = function (row) { return by + pad + row * (cell + gap); };

        // ── Nhãn "Wall" ────────────────────────────────────────────────
        // Ngoài mép trái bàn, canh giữa theo chiều cao bàn. Nó giải thích cột vàng
        // trong bàn: các ô dồn về đó rồi DỪNG, chứ không chạy ra khỏi bàn.
        if (p.wallLabel) {
            this._text(page, p.wallLabel, 15, G2_C.tutTitle, bx / 2, by + size / 2);
        }

        // ── Dấu cộng / dấu bằng ────────────────────────────────────────
        // Vẽ SAU bàn cờ nên nằm đè lên mép hai ô hai bên — đúng như ảnh gốc, icon nêm
        // vào khe chứ không phải một ô riêng.
        var gl = p.glyphs || [];
        for (i = 0; i < gl.length; i++) {
            var g = gl[i];
            var gx = cx(g.gapAfterCol) + cell + gap / 2;
            var gy = cy(g.row) + cell / 2;
            var gs = cell * 0.42;
            if (g.kind === 'plus') g2DrawPlus(dn, gx, gy, gs, G2_C.tutTitle);
            else                   g2DrawEquals(dn, gx, gy, gs, G2_C.tutTitle);
        }

        // ── Mũi tên ────────────────────────────────────────────────────
        // Chạy từ MÉP ô nguồn tới TÂM ô đích. Lấy mép chứ không lấy tâm vì ở trang 1
        // ô nguồn có số: bắt đầu từ tâm là đuôi mũi tên đè lên đúng con số đang muốn
        // người ta nhìn.
        var ar = p.arrows || [];
        for (i = 0; i < ar.length; i++) {
            var a = ar[i];
            var xFrom = (a.dir === 'left') ? cx(a.fromCol) : cx(a.fromCol) + cell;
            var xTo = cx(a.toCol) + cell / 2;
            var ay = cy(a.row) + cell / 2;
            var len = Math.abs(xTo - xFrom);
            if (len < 20) continue;
            g2DrawArrow(dn, (xFrom + xTo) / 2, ay, len, cell * 0.40, a.dir, G2_C.tutTitle, 235);
        }

        // ── Dòng ghi chú (chỉ trang 3) ─────────────────────────────────
        if (p.note) this._text(page, p.note, 15, G2_C.inkSoft, W / 2, by - 26);

        // ── Nút chính ──────────────────────────────────────────────────
        var last = (this._idx === G2_TUT_PAGES.length - 1);
        var bw = 210, bh = 54;
        this._btnNext = { x: (W - bw) / 2, y: 116, w: bw, h: bh };
        g2FillRound(dn, this._btnNext.x, this._btnNext.y - 4, bw, bh, 16,
                    [Math.round(G2_C.play[0] * 0.72), Math.round(G2_C.play[1] * 0.72),
                     Math.round(G2_C.play[2] * 0.72)]);
        g2FillRound(dn, this._btnNext.x, this._btnNext.y, bw, bh, 16, G2_C.play);
        this._text(page, last ? 'START' : 'NEXT', 20, G2_C.onDark, W / 2, this._btnNext.y + bh / 2);

        // ── Ba chấm phân trang ─────────────────────────────────────────
        var dr = 5, dgap = 20;
        var dx0 = W / 2 - (G2_TUT_PAGES.length - 1) * dgap / 2;
        for (i = 0; i < G2_TUT_PAGES.length; i++) {
            dn.drawDot(cc.p(dx0 + i * dgap, 74), i === this._idx ? dr + 1 : dr,
                       g2c(i === this._idx ? G2_C.tutTitle : [168, 156, 144]));
        }

        // ── SKIP ───────────────────────────────────────────────────────
        // Người chơi đã biết 2048 (phần lớn người chơi) phải có đường ra ngay ở trang
        // 1. Vùng chạm nới rộng hơn chữ nhiều vì chữ 14 điểm ở góc màn là mục tiêu rất
        // khó bấm trúng bằng ngón cái.
        this._text(page, 'SKIP', 15, G2_C.inkSoft, W - 26, H - 44, 1);
        this._btnSkip = { x: W - 96, y: H - 66, w: 88, h: 44 };
    },

    // ══ ĐIỀU HƯỚNG ═════════════════════════════════════════════════════

    _next: function () {
        this._idx += 1;
        if (this._idx >= G2_TUT_PAGES.length) { this._finish(); return; }
        this._buildPage();
    },

    /**
     * Đóng tutorial.
     *
     * Đánh dấu đã xem KỂ CẢ khi bấm SKIP: bấm skip là một lời tuyên bố "tôi biết rồi",
     * bắt xem lại ở lần vào sau là không nghe lời người chơi. Ai muốn xem lại thì có
     * nút "?" ở sảnh.
     */
    _finish: function () {
        G2Profile.markTutorial();
        var cb = this._onDone;
        this._onDone = null;
        this.removeFromParent(true);
        if (cb) cb();
    },

    _hit: function (b, x, y) {
        return b && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
    },

    _setupInput: function () {
        var self = this;

        var touch = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function () { return true; },   // nuốt hết, sảnh ở dưới không được ăn
            onTouchEnded: function (t) {
                var loc = t.getLocation();
                if (self._hit(self._btnSkip, loc.x, loc.y)) { self._finish(); return; }
                // Chạm chỗ nào cũng sang trang. Nút NEXT vẫn có, vì nút là thứ nói cho
                // người ta biết RẰNG chạm được — chứ chờ người chơi tự đoán thì họ ngồi
                // nhìn trang 1 rồi thoát game.
                self._next();
            }
        });
        cc.eventManager.addListener(touch, this);

        var kb = cc.EventListener.create({
            event: cc.EventListener.KEYBOARD,
            onKeyPressed: function (key) {
                if (key === cc.KEY.escape) { self._finish(); return; }
                self._next();
            }
        });
        cc.eventManager.addListener(kb, this);
    }
});
