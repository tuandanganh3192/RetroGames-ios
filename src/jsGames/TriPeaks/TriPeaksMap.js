/**
 * TriPeaks — TriPeaksMap.js — bảng chọn 200 màn, cuộn dọc.
 *
 * Khuôn lấy nguyên từ `src/jsGames/RoyalMatch/RoyalMatchMap.js` (#458 bảng dọc,
 * #461 ghim màn đang chơi, #496/#498 chỉnh mượt). Chép khuôn chứ không gọi lại
 * lớp đó: RoyalMatchMap đọc thẳng RMLevels/RMProfile/RMAssets và nằm trong nhóm
 * 21 game casual ĐANG ĐÓNG BĂNG — kéo nó sang đây là kéo theo cả một cây phụ
 * thuộc, và bất cứ sửa đổi nào cho game bài cũng thành sửa vào game đóng băng.
 *
 * Cái được chép là ba thứ đã trả giá mới có:
 *
 *  1. HỒ HÀNG (row pool). 50 hàng × 4 ô = 200 ô; dựng hết một lượt là 200 node
 *     + 200 DrawNode nằm chờ. Chỉ dựng những hàng lọt khung nhìn, nới mỗi đầu
 *     một hàng để lúc kéo không thấy ô "bật" ra ở mép.
 *  2. CUỘN CÓ QUÁN TÍNH. Nhả tay rồi bảng còn trôi (#498). Giảm tốc bằng luỹ
 *     thừa theo `dt` chứ không trừ theo khung — máy tụt khung mà trừ theo khung
 *     thì cùng một cú vuốt lúc đi xa lúc đi gần.
 *  3. GAIN 1.9. Bảng 50 hàng, kéo 1:1 thì đi hết mất hơn chục cú vuốt.
 *
 * KHÔNG có banner ở đây: banner chỉ sống trong ván (#333, #334).
 */

/* global cc, ccui, CardProfile, CardTable, TriPeaksDefs, TriPeaksLevels, tpDrawStar */

var TP_MAP_TOPBAR = 62;
var TP_MAP_BOTBAR = 52;

/**
 * Bốn cột. Khung của dự án luôn rộng 500 điểm (FIXED_WIDTH), nên ô ra 109 điểm:
 * vừa đủ số màn ba chữ số cỡ 26 và một hàng ba sao cỡ 9 bên dưới. Năm cột ra ô
 * 86 thì ba sao dính vào nhau; ba cột ra ô 150, một khung nhìn chỉ còn 12 màn.
 */
var TP_MAP_COLS = 4;
var TP_MAP_MARGIN = 16;
var TP_MAP_GAPX = 10;
var TP_MAP_GAPY = 14;
var TP_MAP_AR = 1.06;          // ô cao hơn rộng bằng ngần này lần
var TP_MAP_BASE = 18;          // lề trên/dưới của nội dung

var TP_MAP_SLOP  = 9;          // đi quá ngần này điểm thì coi là CUỘN, không phải chạm
var TP_MAP_GAIN  = 1.9;
var TP_MAP_DECAY = 0.06;
var TP_MAP_STOP  = 26;
var TP_MAP_MAXV  = 5200;

/** Màu viền ô theo chặng. Người chơi đọc ra ba vùng độ khó mà không cần chú giải. */
var TP_MAP_TIER = [
    [ 92, 176, 118],   // DỄ  — xanh
    [222, 176,  56],   // VỪA — hổ phách
    [214,  96,  84]    // KHÓ — đỏ
];

// 06/11 (reskin JAZZ AGE SKYLINE 1929): theme tron bo ham ban do qua `TriPeaksJazz.map` (TriPeaksJazzMap.js) - ham cung
// ten bi thay, ban goc giu ten `_tj<ten>`. Khong co theme (ban live) -> y nhu cu.
var TriPeaksMap = cc.Layer.extend((function (o) {
    var mix = (typeof TriPeaksJazz !== 'undefined' && TriPeaksJazz.map) ? TriPeaksJazz.map : {};
    for (var k in mix) { if (o[k] !== undefined) o['_tj' + k] = o[k]; o[k] = mix[k]; }
    return o;
})({

    /**
     * @param scene  TriPeaksGameScene. Chọn màn ⇒ scene.startLevel(n);
     *               đóng bảng ⇒ scene.backToLobby().
     */
    ctor: function (scene) {
        this._super();
        this._scene = scene;

        this.W = cc.winSize.width;
        this.H = cc.winSize.height;
        // 08/12 iOS: vung an toan tren (CardTable.safeTop - chi iOS doc > 0); theme Jazz ha dai tren + o cuon xuong ST.
        this.ST = (typeof CardTable !== 'undefined' && CardTable.safeTop) ? CardTable.safeTop() : 0;
        // Popups.js dùng chung đọc đúng ba trường này. Đặt trước khi dựng bất cứ
        // popup nào, không thì popup rơi về font mặc định của app.
        this._W = this.W;
        this._H = this.H;
        this._uiFont = TriPeaksDefs.FONT;

        this._scroll = 0;
        this._winLo = -1;
        this._winHi = -1;
        this._rowPool = {};
        this._drag = null;
        this._flingFn = null;
        this._flingV = 0;
        this._busy = false;
        this._closing = false;

        var st = CardProfile.stats('tripeaks');
        this._maxOpen = Math.max(1, Math.min(TriPeaksDefs.MAX_LEVEL, st.level | 0));
        this._stars = st.stars || {};
        this._rows = Math.ceil(TriPeaksLevels.COUNT / TP_MAP_COLS);

        this._measure();
        this._buildBg();
        this._buildMap();
        this._buildBars();
        this._scrollToLevel(this._maxOpen);
        this._initInput();

        // Dựng lại một nhát ở khung sau: lúc ctor chạy, cc.view có thể chưa chốt
        // xong khung nhìn thật trên JSB. Rẻ vì cửa sổ chỉ chừng sáu hàng.
        var self = this;
        this.scheduleOnce(function () {
            if (!self._closing) self._layoutMap(true);
        }, 0);

        cc.log('TP map: ' + this._rows + ' hang, mo toi man ' + this._maxOpen +
               '/' + TriPeaksLevels.COUNT);
        return true;
    },

    onExit: function () {
        // Bộ hẹn giờ trôi sống theo node; node đi rồi mà nó còn chạy thì mỗi
        // nhịp đụng vào _layoutMap của một bảng đã gỡ.
        this._stopFling();
        if (this._touchLsn) { cc.eventManager.removeListener(this._touchLsn); this._touchLsn = null; }
        if (this._keyLsn) { cc.eventManager.removeListener(this._keyLsn); this._keyLsn = null; }
        this._super();
    },

    /* ── hình học ─────────────────────────────────────────────────────── */

    _measure: function () {
        this._tw = (this.W - TP_MAP_MARGIN * 2 - TP_MAP_GAPX * (TP_MAP_COLS - 1)) / TP_MAP_COLS;
        this._th = Math.round(this._tw * TP_MAP_AR);
        this._rowStep = this._th + TP_MAP_GAPY;
    },

    _colX: function (c) {
        return TP_MAP_MARGIN + c * (this._tw + TP_MAP_GAPX) + this._tw / 2;
    },

    /**
     * Nền dạ, vẽ MỘT LẦN. Cùng tông với CardTable để đi từ bảng vào ván không
     * thấy đổi màu bàn — hai màn hình phải trông như hai phần của một chỗ.
     */
    _buildBg: function () {
        var d = new cc.DrawNode();
        d.drawRect(cc.p(0, 0), cc.p(this.W, this.H),
                   CardTable.FELT, 0, CardTable.FELT);
        this.addChild(d, 0);
    },

    _buildMap: function () {
        this._mapRoot = new cc.Node();
        // z = 1: nằm DƯỚI hai dải che. Chúng đục nên che luôn phần lưới tràn ra
        // ngoài — khỏi cần ClippingNode (trên JSB nó chạy bằng stencil, có máy
        // vẽ sai, không đáng đổi lấy chút gọn gàng).
        this.addChild(this._mapRoot, 1);
    },

    _viewH: function () { return this.H - TP_MAP_TOPBAR - TP_MAP_BOTBAR; },
    _viewY0: function () { return TP_MAP_BOTBAR; },
    _viewTop: function () { return this._viewY0() + this._viewH(); },

    _contentH: function () {
        return TP_MAP_BASE * 2 + this._rows * this._th + (this._rows - 1) * TP_MAP_GAPY;
    },

    _maxScroll: function () { return Math.max(0, this._contentH() - this._viewH()); },

    _clampScroll: function () {
        if (this._scroll < 0) this._scroll = 0;
        var m = this._maxScroll();
        if (this._scroll > m) this._scroll = m;
    },

    /**
     * Khoảng cách từ MÉP TRÊN nội dung xuống TÂM hàng r.
     *
     * Bảng đọc từ trên xuống: hàng 0 là màn 1-4, hàng cuối là màn 197-200. Mọi
     * phép tính đi theo trục "xuống dưới" rồi đổi dấu ĐÚNG MỘT LẦN ở `_rowY` —
     * ít dấu trừ lẫn lộn hơn là tính từ đáy lên.
     */
    _rowDepth: function (r) {
        return TP_MAP_BASE + r * this._rowStep + this._th / 2;
    },

    _rowY: function (r) {
        return this._viewTop() + this._scroll - this._rowDepth(r);
    },

    /* ── cuộn quán tính (#498) ────────────────────────────────────────── */

    _startFling: function (v) {
        this._stopFling();
        if (!v || Math.abs(v) < TP_MAP_STOP) return;
        if (v > TP_MAP_MAXV) v = TP_MAP_MAXV;
        if (v < -TP_MAP_MAXV) v = -TP_MAP_MAXV;

        var self = this;
        this._flingV = v;
        this._flingFn = function (dt) {
            if (self._busy || self._closing || self._drag) { self._stopFling(); return; }
            // Khung đầu sau một lần đứng hình có thể to bất thường; chặn lại kẻo
            // một nhịp nhảy mất cả trang.
            if (dt > 0.05) dt = 0.05;

            self._scroll += self._flingV * dt;
            self._flingV *= Math.pow(TP_MAP_DECAY, dt);

            var before = self._scroll;
            self._clampScroll();
            // Bị kẹp lại = đã chạm mép, trôi thêm cũng không đi đâu. Không cho
            // nảy: bảng chọn màn không phải danh sách iOS, nảy chỉ làm hàng cuối
            // rung rung khó bấm.
            if (before !== self._scroll) { self._layoutMap(false); self._stopFling(); return; }

            self._layoutMap(false);
            if (Math.abs(self._flingV) < TP_MAP_STOP) self._stopFling();
        };
        this.schedule(this._flingFn, 0);
    },

    _stopFling: function () {
        if (!this._flingFn) return;
        this.unschedule(this._flingFn);
        this._flingFn = null;
        this._flingV = 0;
    },

    _scrollToLevel: function (n) {
        this._stopFling();
        var r = Math.floor((Math.max(1, n) - 1) / TP_MAP_COLS);
        // 0.45 chứ không 0.5: hàng đang chơi tới nằm hơi CAO hơn giữa khung, nên
        // mắt thấy luôn hai ba hàng khoá phía dưới — thứ sắp mở ra.
        this._scroll = this._rowDepth(r) - this._viewH() * 0.45;
        this._clampScroll();
        this._layoutMap(true);
    },

    /* ── dựng lưới ────────────────────────────────────────────────────── */

    _layoutMap: function (force) {
        var step = this._rowStep, view = this._viewH(), k;

        var lo = Math.ceil((this._scroll - TP_MAP_BASE - this._th) / step) - 1;
        var hi = Math.floor((this._scroll + view - TP_MAP_BASE) / step) + 1;
        if (lo < 0) lo = 0;
        if (hi > this._rows - 1) hi = this._rows - 1;

        if (!force && lo === this._winLo && hi === this._winHi) {
            // Cửa sổ không đổi: chỉ DỜI node hàng đang có, không tạo/xoá gì. Đây
            // là nhánh chạy ở mọi khung lúc đang kéo — có nó thì cuộn không sinh
            // rác, mà rác dồn giữa lúc cuộn chính là đường tới SIGSEGV.
            for (k in this._rowPool) {
                this._rowPool[k].setPositionY(this._rowY(parseInt(k, 10)));
            }
            return;
        }

        for (k in this._rowPool) {
            var num = parseInt(k, 10);
            if (num < lo || num > hi || force) {
                this._rowPool[k].removeFromParent(true);
                delete this._rowPool[k];
            }
        }
        for (var r = lo; r <= hi; r++) {
            if (!this._rowPool[r]) {
                var row = this._makeRow(r);
                this._mapRoot.addChild(row, 1);
                this._rowPool[r] = row;
            }
            this._rowPool[r].setPosition(0, this._rowY(r));
        }
        this._winLo = lo;
        this._winHi = hi;
    },

    /** Một HÀNG: node neo x = 0 (nên x của ô con là x màn hình), y = tâm hàng. */
    _makeRow: function (r) {
        var host = new cc.Node();
        var tiles = [];
        for (var c = 0; c < TP_MAP_COLS; c++) {
            var n = r * TP_MAP_COLS + c + 1;
            if (n > TriPeaksLevels.COUNT) break;    // hàng cuối có thể thiếu ô
            var tile = this._makeTile(n);
            // Tâm CỐ ĐỊNH để dò chạm: ô đang chạy hoạt cảnh rung thì
            // getPosition trả chỗ tức thời, bấm hai nhát liền là nhát sau trượt.
            tile.__cx = this._colX(c);
            tile.__level = n;
            tile.setPosition(tile.__cx, 0);
            host.addChild(tile, 1);
            tiles.push(tile);
        }
        host.__tiles = tiles;
        return host;
    },

    /**
     * Một Ô: MỘT DrawNode (nền + viền + sao) và MỘT nhãn số màn.
     *
     * Gộp hết vào một DrawNode có lý do đo được: cuộn hết 50 hàng là dựng đi
     * dựng lại vài trăm ô, mỗi ô thêm một node là thêm một lần cấp phát và một
     * lần cắt batch. Ô khoá thì bỏ luôn phần sao — người chơi chưa từng vào màn
     * đó, ba ngôi sao rỗng chỉ là ba vệt nhiễu.
     */
    _makeTile: function (n) {
        var host = new cc.Node();
        var w = this._tw, h = this._th;
        var open = n <= this._maxOpen;
        var got = this._stars[n] | 0;
        var tier = TriPeaksDefs.band(n);

        var edge = open ? TP_MAP_TIER[tier] : [80, 100, 88];
        var fill = open ? cc.color(24, 78, 56, 255) : cc.color(20, 46, 36, 255);
        var ecol = cc.color(edge[0], edge[1], edge[2], 255);

        var d = new cc.DrawNode();
        d.drawRect(cc.p(-w / 2, -h / 2), cc.p(w / 2, h / 2), fill, 3, ecol);

        if (open) {
            var gold = cc.color(TriPeaksDefs.C_GOLD[0], TriPeaksDefs.C_GOLD[1],
                                TriPeaksDefs.C_GOLD[2], 255);
            var dim = cc.color(52, 78, 64, 255);
            for (var i = 0; i < 3; i++) {
                tpDrawStar(d, (i - 1) * 22, -h / 2 + 20, 9, i < got ? gold : dim);
            }
        }
        host.addChild(d, 0);

        var t = new ccui.Text('' + n, this._uiFont, open ? 28 : 22);
        t.setAnchorPoint(0.5, 0.5);
        t.setPosition(0, open ? 8 : 0);
        t.setColor(cc.color(open ? 236 : 120, open ? 240 : 140, open ? 236 : 126));
        host.addChild(t, 1);

        // Ô ĐANG CHƠI TỚI: viền vàng nhấp nháy. RepeatForever nằm NGOÀI CÙNG —
        // nhét trong cc.Sequence là action chết im ở khung đầu, không log, không
        // lỗi (memory cc-repeatforever-ngoai-cung, đã dính hai lần).
        if (n === this._maxOpen) {
            var ring = new cc.DrawNode();
            var rc = cc.color(255, 226, 92, 255);
            ring.drawRect(cc.p(-w / 2 - 3, -h / 2 - 3), cc.p(w / 2 + 3, h / 2 + 3),
                          cc.color(0, 0, 0, 0), 3, rc);
            host.addChild(ring, 2);
            ring.runAction(cc.repeatForever(cc.sequence(
                cc.fadeTo(0.5, 80), cc.fadeTo(0.5, 255))));
        }

        host.__unlocked = open;
        return host;
    },

    /* ── hai dải che ──────────────────────────────────────────────────── */

    _buildBars: function () {
        var W = this.W, H = this.H;

        // Đục hoàn toàn: hàng ô cuộn CHUI XUỐNG dưới chúng chứ không biến mất
        // giữa màn. Trong suốt một chút là thấy ô lấp ló, đọc như lỗi vẽ.
        var d = new cc.DrawNode();
        d.drawRect(cc.p(0, H - TP_MAP_TOPBAR), cc.p(W, H),
                   CardTable.HUD_BG, 0, CardTable.HUD_BG);
        d.drawRect(cc.p(0, 0), cc.p(W, TP_MAP_BOTBAR),
                   CardTable.HUD_BG, 0, CardTable.HUD_BG);
        this.addChild(d, 10);

        var title = new ccui.Text('SELECT LEVEL', this._uiFont, 22);
        title.setAnchorPoint(0.5, 0.5);
        title.setPosition(W / 2, H - TP_MAP_TOPBAR / 2);
        title.setColor(cc.color(236, 240, 236));
        this.addChild(title, 11);

        var back = new ccui.Text('< BACK', this._uiFont, 18);
        back.setAnchorPoint(0, 0.5);
        back.setPosition(16, H - TP_MAP_TOPBAR / 2);
        back.setColor(cc.color(190, 210, 196));
        this.addChild(back, 11);
        this._backBtn = back;

        var total = 0;
        for (var k in this._stars) total += this._stars[k] | 0;
        var lb = new ccui.Text(total + ' / ' + (TriPeaksLevels.COUNT * 3) + ' STARS',
                               this._uiFont, 17);
        lb.setAnchorPoint(0.5, 0.5);
        lb.setPosition(W / 2, TP_MAP_BOTBAR / 2);
        lb.setColor(cc.color(TriPeaksDefs.C_GOLD[0], TriPeaksDefs.C_GOLD[1],
                             TriPeaksDefs.C_GOLD[2]));
        this.addChild(lb, 11);
    },

    /* ── chạm ─────────────────────────────────────────────────────────── */

    _initInput: function () {
        var self = this;
        this._touchLsn = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (t, ev) {
                if (ev && ev.stopPropagation) ev.stopPropagation();
                if (self._busy || self._closing) return true;
                // Chạm là DỪNG cú trôi đang chạy — ngón tay bao giờ cũng thắng.
                self._stopFling();
                var loc = t.getLocation();
                self._drag = { y0: loc.y, s0: self._scroll, moved: 0,
                               v: 0, tLast: Date.now() };
                return true;
            },
            onTouchMoved: function (t) {
                if (!self._drag || self._busy) return;
                var loc = t.getLocation(), d = self._drag;
                var prev = (d.yLast === undefined) ? d.y0 : d.yLast;
                d.moved += Math.abs(loc.y - prev);

                // Vận tốc ngón tay, lọc trung bình trượt: lấy đúng hai điểm cuối
                // thì nó nhảy loạn (Android trả sự kiện chạm không đều nhịp, có
                // khung dt = 1 ms cho vận tốc vống lên chục lần).
                var now = Date.now();
                var dt = (now - d.tLast) / 1000;
                if (dt < 0.008) dt = 0.008;
                d.tLast = now;
                d.v = (loc.y - prev) / dt * 0.65 + d.v * 0.35;
                d.yLast = loc.y;

                // CỘNG, không trừ. _rowY = viewTop + scroll - depth, nên scroll
                // tăng là lưới đi LÊN, tức đi theo ngón tay. Bản trừ làm cuộn
                // NGƯỢC và chỉ vuốt thử trên máy thật mới thấy.
                self._scroll = d.s0 + (loc.y - d.y0) * TP_MAP_GAIN;
                self._clampScroll();
                self._layoutMap(false);
            },
            onTouchEnded: function (t) {
                var d = self._drag;
                self._drag = null;
                if (self._busy || self._closing) return;
                // Ngưỡng đặt trên TỔNG quãng ngón tay đi, không phải khoảng cách
                // đầu-cuối: vuốt lên rồi xuống về chỗ cũ vẫn là vuốt.
                if (d && d.moved >= TP_MAP_SLOP) {
                    self._startFling(d.v * TP_MAP_GAIN);
                    return;
                }
                self._tapAt(t.getLocation());
            },
            onTouchCancelled: function () { self._drag = null; }
        });
        cc.eventManager.addListener(this._touchLsn, this);

        // Back cứng CHỈ bắt được ở onKeyReleased (memory back-cung-chi-onkeyreleased).
        this._keyLsn = cc.EventListener.create({
            event: cc.EventListener.KEYBOARD,
            onKeyReleased: function (code, ev) {
                if (code !== cc.KEY.back && code !== cc.KEY.backspace &&
                    code !== cc.KEY.escape) return;
                if (ev && ev.stopPropagation) ev.stopPropagation();
                self._close();
            }
        });
        cc.eventManager.addListener(this._keyLsn, this);
    },

    _tapAt: function (loc) {
        if (loc.y >= this.H - TP_MAP_TOPBAR) {
            // Cả dải trên là vùng chạm của nút BACK: ô chữ "< BACK" rộng 60 điểm
            // là quá bé cho ngón cái ở góc trên trái, chỗ với tới kém nhất màn.
            if (loc.x <= 120) this._close();
            return;
        }
        // Chạm rơi vào dải dưới thì dừng: hàng đang trôi phía sau nó vẫn còn
        // trong hồ, không chặn là bấm trúng một màn mình không hề nhìn thấy.
        if (loc.y <= TP_MAP_BOTBAR) return;

        var hw = this._tw / 2, hh = this._th / 2;
        for (var k in this._rowPool) {
            var row = this._rowPool[k];
            if (Math.abs(loc.y - row.getPositionY()) > hh) continue;
            var tiles = row.__tiles;
            for (var i = 0; i < tiles.length; i++) {
                var nd = tiles[i];
                if (Math.abs(loc.x - nd.__cx) > hw) continue;
                if (!nd.__unlocked) { this._deny(nd); return; }
                this._pick(nd);
                return;
            }
            return;   // đúng hàng, nhưng rơi vào khe giữa hai ô
        }
    },

    /**
     * Ô khoá: rung ngang một nhịp, không bật hộp thoại.
     *
     * Chạm nhầm ô khoá xảy ra liên tục; mỗi lần một hộp phải bấm OK thì phiền
     * hơn chính cái lỗi.
     */
    _deny: function (nd) {
        nd.stopAllActions();
        nd.setPosition(nd.__cx, 0);
        nd.runAction(cc.sequence(
            cc.moveBy(0.05, cc.p(7, 0)), cc.moveBy(0.05, cc.p(-14, 0)),
            cc.moveBy(0.05, cc.p(12, 0)), cc.moveBy(0.05, cc.p(-5, 0))));
    },

    _pick: function (nd) {
        this._busy = true;
        var self = this, n = nd.__level;
        // Nhấn xuống rồi bung ra trước khi vào ván: một phần tư giây đó là phản
        // hồi duy nhất báo "đã nhận lệnh", bỏ đi thì màn hình đổi đột ngột và
        // người chơi không chắc mình vừa bấm trúng ô nào.
        nd.stopAllActions();
        nd.setScale(1);
        nd.runAction(cc.sequence(
            cc.scaleTo(0.07, 0.88), cc.scaleTo(0.10, 1.12),
            cc.callFunc(function () {
                cc.log('TP map: chon man ' + n);
                self._scene.startLevel(n);
            })));
    },

    _close: function () {
        if (this._closing) return;
        this._closing = true;
        this._stopFling();
        this._scene.backToLobby();
    }
}));
