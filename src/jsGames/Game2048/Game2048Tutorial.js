/**
 * Game2048Tutorial.js — ba trang hướng dẫn, hiện đúng LẦN ĐẦU bấm chơi.
 *
 * Nội dung ba trang nằm ở G2_TUT_PAGES (Game2048Defs.js), file này chỉ lo dựng hình.
 *
 * Reskin khối gỗ (01/11/2026): nền phòng đồ chơi phủ tối, bàn minh hoạ là khay gỗ + khối thật (g2MiniBoard — y hệt
 * bàn chơi), nút NEXT / START là nút gỗ xanh của popup. Mũi tên / dấu cộng / dấu bằng vẫn là DrawNode vàng vẽ một
 * lần mỗi trang (không có trên tờ art).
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
        // iOS dọc: vùng tai thỏ / Dynamic Island (đv winSize) -> tiêu đề / SKIP / bàn minh hoạ tính như màn cao H - st,
        // nền + lớp phủ vẫn phủ kín H. Android / portal cũ chưa có hàm = 0 -> y như cũ.
        this._st = (typeof GameUtils !== 'undefined' && GameUtils.safeTopDesign) ? GameUtils.safeTopDesign() : 0;
        if (!(this._st > 0)) this._st = 0;
        this._onDone = onDone || null;
        this._idx = 0;
        this._page = null;

        // Nền đục kín màn: tutorial phải che hẳn sảnh, thấy lờ mờ bàn cờ sảnh phía sau
        // là mắt không biết nhìn bàn cờ nào. Nền phòng đồ chơi + lớp phủ tối cho chữ vàng nổi.
        // Mở: nền + lớp phủ hiện dần (sảnh mờ đi phía sau, G2_FX.scrim) trong lúc trang 1 bung từng phần. Đóng: cả lớp mờ
        // đi (cascade opacity) rồi mới gỡ — xem _finish.
        this.setCascadeOpacityEnabled(true);
        this._closing = false;
        var bg = g2BgSprite(this._W, this._H), sc = new cc.LayerColor(g2c(G2_C.scrim, 150), this._W, this._H);
        this.addChild(bg, 0);
        this.addChild(sc, 1);
        var bo = bg.getOpacity(), so = sc.getOpacity();
        bg.setOpacity(0);
        sc.setOpacity(0);
        bg.runAction(cc.fadeTo(G2_FX.scrim, bo));
        sc.runAction(cc.fadeTo(G2_FX.scrim, so));

        this._buildPage(true);
        this._setupInput();
        return true;
    },

    _text: function (parent, str, size, col, x, y, ax) {
        var t = g2Txt(str, size, col, 2);
        t.setAnchorPoint(cc.p(ax === undefined ? 0.5 : ax, 0.5));
        t.setPosition(x, y);
        parent.addChild(t, 6);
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
     *
     * Hoạt cảnh (anh 05/11, G2_FX): trang sau trượt vào từ phải; tiêu đề bung từng dòng, khối trên bàn bung lan chéo (khối
     * + số cùng nhịp), mũi tên hiện sau cùng rồi nhích lặp theo hướng vuốt, nút NEXT / START bung rồi thở.
     *
     * @param first  trang đầu (vừa mở): không trượt, nền đang hiện dần ở ctor
     */
    _buildPage: function (first) {
        if (this._page) { this._page.removeFromParent(true); this._page = null; }
        var F = G2_FX;

        var page = new cc.Node();
        page.setCascadeOpacityEnabled(true);
        this.addChild(page, 5);
        this._page = page;

        // Dấu cộng / dấu bằng + ba chấm — vẽ MỘT lần mỗi trang, nằm trên khối số. Mũi tên vẽ riêng (dnA, cũng một lần)
        // để nhích được theo hướng vuốt mà dấu cộng / bằng đứng yên.
        var dn = new cc.DrawNode();
        page.addChild(dn, 5);
        var dnA = new cc.DrawNode();
        page.addChild(dnA, 5);
        this._dns = [dn, dnA];
        var fxt = [];     // dòng tiêu đề -> bung so le

        var W = this._W, H = this._H - this._st;        // iOS: trừ tai thỏ (st = 0 -> H cũ)
        var p = G2_TUT_PAGES[this._idx];
        var i, r, c;

        // ── Tiêu đề ────────────────────────────────────────────────────
        // Tự tách dòng theo '\n' và dựng mỗi dòng một ccui.Text thay vì thả cả chuỗi
        // nhiều dòng vào một Text: bản JSB canh dòng của Label không đều, dòng hai bị
        // hụt và cả khối tiêu đề nhìn như bị lệch.
        var lines = ('' + p.title).split('\n');
        var lh = 34, titleTop = H - 78;
        for (i = 0; i < lines.length; i++) {
            fxt.push(this._text(page, lines[i], 28, G2_C.gold, W / 2, titleTop - i * lh));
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

        // Khay gỗ ôm ngoài bàn minh hoạ, ruột khay = bàn (như g2Metrics của bàn thật).
        var A = G2_ART.tray;
        var tsx = size / (A.w - A.win[0] - A.win[2]), tsy = size / (A.h - A.win[1] - A.win[3]);
        var tray = g2Sp('tray');
        tray.setAnchorPoint(cc.p(0, 0));
        tray.setPosition(bx - A.win[0] * tsx, by - A.win[3] * tsy);
        tray.setScale(tsx, tsy);
        page.addChild(tray, 0);

        var tiles = [];
        var geo = g2MiniBoard(page, bx, by, size, p.n, p.cells, {
            nums: true,
            tiles: tiles,
            wallCol: p.wallCol,
            // Khe rộng gấp ba bàn thật: dấu cộng và dấu bằng phải nằm LỌT trong khe
            // giữa hai ô. Để khe mặc định thì hai icon ấy phủ gần kín hai ô hai bên và
            // không còn đọc được số nào.
            gapRatio: 0.062
        });
        var cell = geo.cell, gap = geo.gap, pad = geo.pad;
        var cx = function (col) { return bx + pad + col * (cell + gap); };
        var cy = function (row) { return by + pad + row * (cell + gap); };

        // ── Nhãn "Wall" ────────────────────────────────────────────────
        // Ngoài mép trái bàn, canh giữa theo chiều cao bàn. Nó giải thích cột vàng
        // trong bàn: các ô dồn về đó rồi DỪNG, chứ không chạy ra khỏi bàn.
        var wall = null;
        if (p.wallLabel) {
            wall = this._text(page, p.wallLabel, 20, G2_C.gold, (bx - A.win[0] * tsx) / 2, by + size / 2);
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
            if (g.kind === 'plus') g2DrawPlus(dn, gx, gy, gs, G2_C.gold);
            else                   g2DrawEquals(dn, gx, gy, gs, G2_C.gold);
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
            g2DrawArrow(dnA, (xFrom + xTo) / 2, ay, len, cell * 0.40, a.dir, G2_C.gold, 235);
        }

        // ── Dòng ghi chú (chỉ trang 3) ─────────────────────────────────
        var note = p.note ? this._text(page, p.note, 20, G2_C.cream, W / 2, by - A.win[3] * tsy - 24) : null;

        // ── Nút chính ──────────────────────────────────────────────────
        var last = (this._idx === G2_TUT_PAGES.length - 1);
        var bw = 220, bh = 70;
        this._btnNext = { x: (W - bw) / 2, y: 104, w: bw, h: bh };
        var nb = g2PopBtn('green', bw, bh, last ? 'START' : 'NEXT', 28);
        nb.setPosition(W / 2, this._btnNext.y + bh / 2);
        page.addChild(nb, 6);

        // ── Ba chấm phân trang ─────────────────────────────────────────
        var dr = 5, dgap = 20;
        var dx0 = W / 2 - (G2_TUT_PAGES.length - 1) * dgap / 2;
        for (i = 0; i < G2_TUT_PAGES.length; i++) {
            dn.drawDot(cc.p(dx0 + i * dgap, 74), i === this._idx ? dr + 1 : dr,
                       g2c(i === this._idx ? G2_C.gold : [190, 160, 120]));
        }

        // ── SKIP ───────────────────────────────────────────────────────
        // Người chơi đã biết 2048 (phần lớn người chơi) phải có đường ra ngay ở trang
        // 1. Vùng chạm nới rộng hơn chữ nhiều vì chữ 14 điểm ở góc màn là mục tiêu rất
        // khó bấm trúng bằng ngón cái.
        this._text(page, 'SKIP', 22, G2_C.cream, W - 26, H - 44, 1);
        this._btnSkip = { x: W - 96, y: H - 66, w: 88, h: 44 };

        // ── Hoạt cảnh trang (mọi thứ kết thúc đúng chỗ / cỡ lúc dựng) ──
        if (!first) {
            page.setPosition(F.tutSlide, 0);
            page.runAction(cc.moveTo(0.28, 0, 0).easing(cc.easeBackOut()));
        }
        for (i = 0; i < fxt.length; i++) g2FxPop(fxt[i], 0.04 + i * F.rowGap);
        var tEnd = 0.16;
        for (i = 0; i < tiles.length; i++) {
            var tl = tiles[i], td = 0.16 + ((p.n - 1 - tl.r) + tl.c) * 0.04;
            g2FxPop(tl.sp, td, 0.3, 1.15, 0.18);
            if (tl.lbl) g2FxPop(tl.lbl, td, 0.3, 1.15, 0.18);
            if (td > tEnd) tEnd = td;
        }
        tEnd += 0.18;
        if (wall) g2FxPop(wall, tEnd);
        if (note) g2FxPop(note, tEnd);
        // Mũi tên: hiện khi khối đã bung xong, rồi nhích lặp theo hướng vuốt (DrawNode chỉ dời chỗ, không vẽ lại).
        if (ar.length) {
            var sx = ar[0].dir === 'left' ? -F.tutNudge : F.tutNudge;
            dnA.setVisible(false);
            dnA.runAction(cc.sequence(cc.delayTime(tEnd), cc.callFunc(function () {
                dnA.setVisible(true);
                dnA.runAction(cc.repeatForever(cc.sequence(
                    cc.moveTo(0.45, sx, 0).easing(cc.easeSineInOut()),
                    cc.moveTo(0.45, 0, 0).easing(cc.easeSineInOut()),
                    cc.delayTime(0.35))));
            })));
        }
        g2FxPop(nb, 0.3);
        g2FxBreath(nb, 1, 1, 0.3 + F.item + 0.05);
    },

    // ══ ĐIỀU HƯỚNG ═════════════════════════════════════════════════════

    _next: function () {
        if (this._closing) return;
        this._idx += 1;
        if (this._idx >= G2_TUT_PAGES.length) { this._finish(); return; }
        this._buildPage(false);
    },

    /**
     * Đóng tutorial.
     *
     * Đánh dấu đã xem KỂ CẢ khi bấm SKIP: bấm skip là một lời tuyên bố "tôi biết rồi",
     * bắt xem lại ở lần vào sau là không nghe lời người chơi. Ai muốn xem lại thì có
     * nút "?" ở sảnh.
     *
     * Rút nhanh (G2_FX.out): cả lớp mờ đi rồi mới gỡ + gọi onDone. Trong lúc mờ lớp này vẫn nuốt chạm và bỏ qua mọi lệnh
     * (_closing), sảnh cũng tự chặn vì _tut còn đó. DrawNode không ăn opacity (màu nằm ở từng đỉnh) nên giấu hẳn ngay.
     */
    _finish: function () {
        if (this._closing) return;
        this._closing = true;
        G2Profile.markTutorial();
        var self = this, i;
        for (i = 0; this._dns && i < this._dns.length; i++) this._dns[i].setVisible(false);
        this.runAction(cc.sequence(cc.fadeTo(G2_FX.out, 0), cc.callFunc(function () {
            var cb = self._onDone;
            self._onDone = null;
            self.removeFromParent(true);
            if (cb) cb();
        })));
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
                if (self._closing) return;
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
                if (self._closing) return;
                if (key === cc.KEY.escape) { self._finish(); return; }
                self._next();
            }
        });
        cc.eventManager.addListener(kb, this);
    }
});
