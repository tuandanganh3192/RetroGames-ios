/**
 * Game2048Lobby.js — sảnh chọn cỡ bàn (reskin khối gỗ đồ chơi, anh duyệt mockup 01/11/2026).
 *
 *   [<]                         [?]
 *        [2][0][4][8]   (logo khối gỗ)
 *      [ CHOOSE YOUR BOARD ]
 *     [ 4x4 ]      [ 5x5 ]      thẻ gỗ, bàn thu nhỏ bằng khối thật
 *     [ 6x6 ]      [ 8x8 ]
 *    [👑 BEST]  [■ TOP TILE]    kỷ lục của cỡ đang chọn
 *    [ ▶ PLAY               ]
 *
 * Toạ độ đo trên mockup (màn 500 x 1147 đv, lưới 25 đv): khối nội dung từ đỉnh nút < tới đáy nút PLAY cao G2L_H. Máy
 * thấp hơn thì co CẢ khối đều (một node gốc setScale), lề trên / dưới co trước — mockup chừa 108 đv mỗi đầu.
 *
 * ══ VÌ SAO PHẢI VẼ BÀN THU NHỎ CHỨ KHÔNG CHỈ VIẾT "6x6" ═════════════════════
 *
 * "6x6" là một con số; một lưới 6 hàng 6 cột là một cảm giác. Người chưa chơi 2048 bao
 * giờ không suy ra được từ "8x8" rằng ván đó dài gấp mấy lần — nhưng nhìn hai bức tranh
 * cạnh nhau thì thấy ngay. Bốn thẻ dùng CHUNG hàm dựng với tutorial (g2MiniBoard): xem
 * trước phải giống hệt thứ hiện ra sau khi bấm Play.
 *
 * ══ HAI CÁCH VÀO GAME, CỐ Ý ════════════════════════════════════════════════
 *
 * Chạm thẻ ĐANG CHỌN = vào chơi luôn. Chạm thẻ khác = chỉ đổi lựa chọn.
 *
 * Nút Play vẫn là nút chính (nó là thứ duy nhất nói cho người mới biết bước tiếp theo là
 * gì). Nhưng người chơi quen thì mỗi lần vào game đều phải bấm đúng hai nhát cho cùng một
 * lựa chọn không đổi — nên thẻ đang chọn nhận luôn vai trò nút bấm. Chạm thẻ KHÁC thì
 * không vào chơi ngay, vì đó là lúc người ta còn đang cân nhắc.
 *
 * KHÔNG có item, KHÔNG có skin, KHÔNG có ví coin, KHÔNG có bảng xếp hạng (repo không có hệ đó).
 */

/** Cao khối nội dung sảnh (đv mockup): đỉnh nút < (y 108) tới đáy nút PLAY (y ~1046). */
var G2L_H = 940;
/** Mockup chừa trên / dưới khối nội dung mỗi đầu ~108 đv; máy thấp co lề trước, tối thiểu G2L_MIN_M. */
var G2L_MAX_M = 108, G2L_MIN_M = 16;

/**
 * Bố cục đo trên mockup scr_lobby (tâm, y tính từ đỉnh khối nội dung xuống). Cỡ mảnh = cỡ gốc (tools/g2_art.py đã cắt
 * đúng cỡ mockup), trừ nút tròn co về 72.
 */
var G2L = {
    back:  { x: 54,  y: 37,  h: 72 },
    help:  { x: 446, y: 37,  h: 72 },
    logo:  { x: 252, y: 142 },
    plank: { x: 250, y: 233 },
    // Anh 05/11 "căn lại 4 ô mode cách đều nhau và cách đều trên dưới": thẻ 190 x 195,6 (342 x 352 px / 1,8) nằm giữa
    // đáy biển CHOOSE YOUR BOARD (233 + 38,3 = 271,3) và đỉnh hai hộp kỷ lục (755 - 44,4 = 710,6): khe đều G = (439,3 -
    // 2 x 195,6) / 3 = 16 cho trên / giữa hai hàng / dưới, khe giữa hai cột cũng 16 (bản cũ: trên 0, giữa 24,4, dưới 23,8,
    // ngang 14)
    cards: [{ x: 147, y: 385.1 }, { x: 353, y: 385.1 }, { x: 147, y: 596.7 }, { x: 353, y: 596.7 }],
    chips: [{ x: 135, y: 755 }, { x: 365, y: 755 }],
    play:  { x: 250, y: 873 }
};

var Game2048Lobby = cc.Layer.extend({

    ctor: function (scene) {
        this._super();

        this._scene = scene || null;

        var ws = cc.director.getWinSize();
        this._W = ws.width;
        this._H = ws.height;
        // iOS dọc: vùng tai thỏ / Dynamic Island (đv winSize) -> khối nội dung sảnh tính như màn cao H - st (cùng đáy),
        // nền vẫn phủ kín H. Android / portal cũ chưa có hàm = 0 -> y như cũ.
        this._st = (typeof GameUtils !== 'undefined' && GameUtils.safeTopDesign) ? GameUtils.safeTopDesign() : 0;
        if (!(this._st > 0)) this._st = 0;

        this._sel = G2Profile.size();
        this._tut = null;                // tutorial đang mở hay không
        this._cards = [];

        this._bg = g2BgSprite(this._W, this._H);
        this.addChild(this._bg, 0);

        this._build(true);
        this._setupInput();
        return true;
    },

    /**
     * SẢNH KHÔNG CÓ QUẢNG CÁO. Chủ dự án chốt: màn chọn cỡ bàn để trống, banner
     * chỉ chạy trong ván (Game2048GameLayer, neo dưới).
     *
     * Vẫn phải gọi hideBanner chứ không chỉ "không gắn": banner của màn chơi là
     * View Android sống độc lập với scene, rời màn chơi về đây nó còn treo nguyên
     * ở đáy. CasualAds.detachBanner chỉ gỡ listener chiều cao, không ẩn View.
     */
    onEnter: function () {
        this._super();
        try { MyGameAds.getInstance().hideBanner(); } catch (ex) {}
        G2048Sound.music(0.38);     // nhạc nền khẽ ở sảnh, vào ván thì to lên (cùng bài, không phát lại)
    },

    /**
     * Bàn mẫu cho thẻ xem trước — SINH THEO CÔNG THỨC, không có Math.random.
     *
     * Ngẫu nhiên thật thì mỗi lần đổi lựa chọn (tức là mỗi lần dựng lại sảnh) bốn bức
     * tranh lại xáo tung, và mắt hiểu cái nhấp nháy đó là "có gì đó vừa xảy ra" trong
     * khi thật ra chẳng có gì. Công thức cho hình cố định mà vẫn đủ lộn xộn để trông
     * như một ván đang chơi dở, và tự chạy đúng với mọi n.
     *
     * Giá trị dừng ở 64: sáu bậc màu đầu của tờ khối (xanh trời -> đỏ thẫm), đủ sặc sỡ như mockup.
     */
    _sampleCells: function (n) {
        var cells = {}, r, c, k;
        for (r = 0; r < n; r++) {
            for (c = 0; c < n; c++) {
                k = (r * 7 + c * 5) % 5;
                if (k === 0 || k === 3) continue;         // chừa khoảng 40% ô trống
                cells[g2Idx(r, c, n)] = Math.pow(2, 1 + ((r * 3 + c) % 6));
            }
        }
        return cells;
    },

    // ══ DỰNG SẢNH ═════════════════════════════════════════════════════
    //
    // Dựng lại TOÀN BỘ mỗi lần đổi lựa chọn. Thẻ được chọn khác thẻ không được chọn ở khung
    // (card_on có quầng vàng) lẫn hai hộp kỷ lục (của cỡ đang chọn) — cập nhật tại chỗ là
    // phải nhớ hoàn tác cho thẻ cũ, sót một thứ là sảnh có hai thẻ cùng sáng. Người chơi bấm
    // nhiều lắm là vài nhát trước mỗi ván, không có gì để tối ưu.
    //
    // Mỗi thẻ / mỗi hộp kỷ lục là MỘT nhóm node đặt ở tâm của nó (con = toạ độ cũ trừ tâm): bung / trượt / nảy cả khối
    // (G2_FX, anh 05/11). Toạ độ màn của mọi mảnh y như bản dựng thẳng lên gốc trước đây.

    /** @param intro true = lần dựng đầu (vào sảnh): các cụm hiện lần lượt; false = dựng lại vì đổi thẻ. */
    _build: function (intro) {
        if (this._root) this._root.removeFromParent(true);
        var W = this._W, H = this._H - this._st, i;     // iOS: trừ tai thỏ (st = 0 -> H cũ)

        // Co cả khối: lề trên/dưới co trước (mockup 108), hết lề mới co nội dung.
        var m = Math.max(G2L_MIN_M, Math.min(G2L_MAX_M, (H - G2L_H) / 2));
        var s = Math.min(1, W / 500, (H - m * 2) / G2L_H);
        var ox = (W - 500 * s) / 2;
        var top = H - Math.max(m, (H - G2L_H * s) / 2);
        this._s = s; this._ox = ox; this._top = top;

        var root = new cc.Node();
        root.setPosition(ox, top);
        root.setScale(s);
        this.addChild(root, 5);
        this._root = root;
        var fx = { cards: [], chips: [] };

        // ── Đầu màn ────────────────────────────────────────────────────
        // Nút quay lại (popup rời game) và "?" (xem lại hướng dẫn — tutorial chỉ tự bật đúng một lần trong đời máy, ai
        // lỡ bấm SKIP là mất luôn nếu không có cửa này).
        // bản một game trên iOS không được rời game: không tạo nút <, _btnBack = null (_hit bỏ qua) (anh 11/12)
        var canLeave = !(typeof GameUtils !== 'undefined' && typeof GameUtils.canLeaveGame === 'function' && !GameUtils.canLeaveGame());
        this._btnBack = canLeave ? this._place(g2SpH('back', G2L.back.h), G2L.back, 4) : null;
        this._btnHelp = this._place(g2SpH('help', G2L.help.h), G2L.help, 4);
        fx.logo = this._place(g2Sp('logo'), G2L.logo, 3).node;
        fx.plank = this._place(g2Sp('plank'), G2L.plank, 3).node;
        var pt = g2Txt('CHOOSE YOUR BOARD', 27, G2_C.cream, 2);
        pt.setPosition(G2L.plank.x, -G2L.plank.y);
        root.addChild(pt, 4);
        fx.pt = pt;

        // ── Lưới 2x2 thẻ cỡ bàn ────────────────────────────────────────
        this._cards = [];
        var A = G2_ART.card, AO = G2_ART.card_on, k = 1 / G2_ART_S;
        for (i = 0; i < G2_SIZES.length; i++) {
            var n = G2_SIZES[i], P = G2L.cards[i], on = (n === this._sel);
            var grp = new cc.Node();
            grp.setPosition(P.x, -P.y);
            grp.setCascadeOpacityEnabled(true);
            root.addChild(grp, 3);
            var card = g2Sp('card');
            grp.addChild(card, 3);
            var rc = this._rect(P, card);
            rc.node = grp;
            var glow = null;
            if (on) {
                // Khung đang chọn có quầng vàng: đặt sao cho RUỘT trùng ruột thẻ thường (mảnh to hơn, viền khác).
                glow = g2Sp('card_on');
                var dx = ((AO.win[0] - AO.win[2]) - (A.win[0] - A.win[2])) * k / 2;
                var dy = ((AO.win[3] - AO.win[1]) - (A.win[3] - A.win[1])) * k / 2;
                glow.setPosition(-dx, -dy);
                grp.addChild(glow, 4);
            }
            // Ruột thẻ (gỗ sẫm phía trên dải tên): bàn thu nhỏ vuông, căn giữa ruột (tính theo toạ độ gốc rồi trừ tâm).
            var wl = P.x - A.w * k / 2 + A.win[0] * k, wr = P.x + A.w * k / 2 - A.win[2] * k;
            var wt = -P.y + A.h * k / 2 - A.win[1] * k, wb = -P.y - A.h * k / 2 + A.win[3] * k;
            var bs = Math.min(wr - wl, wt - wb) - 12;
            var tiles = [];
            g2MiniBoard(grp, (wl + wr - bs) / 2 - P.x, (wt + wb - bs) / 2 + P.y, bs, n, this._sampleCells(n),
                        { z: 5, tiles: tiles });
            // Dải tên dưới đáy thẻ.
            var lb = g2Txt(n + 'x' + n, 30, G2_C.cream, 2);
            lb.setPosition(0, -A.h * k / 2 + A.win[3] * k * 0.56);
            grp.addChild(lb, 6);
            rc.n = n;
            this._cards.push(rc);
            fx.cards.push({ grp: grp, glow: glow, tiles: tiles, n: n, on: on });
        }

        // ── Kỷ lục của cỡ bàn đang chọn ────────────────────────────────
        //
        // Chỉ của đúng cỡ bàn đang chọn: kỷ lục ở đây có một việc duy nhất — nói cho người
        // chơi biết đích cần vượt của ván sắp bắt đầu.
        var best = G2Profile.best(this._sel), bt = G2Profile.bestTile(this._sel);
        fx.chips.push(this._statChip(G2L.chips[0], 'crown', 'BEST', best > 0 ? ('' + best) : '-', 0));
        fx.chips.push(this._statChip(G2L.chips[1], 'tile', 'TOP TILE', bt > 0 ? ('' + bt) : '-', bt));

        // ── Nút Play ───────────────────────────────────────────────────
        this._btnPlay = this._place(g2Sp('play'), G2L.play, 3);
        this._btnPlay.breath = true;

        this._fxRun(fx, intro);
    },

    /** Vùng chạm (toạ độ màn) của mảnh sp đặt tâm P (toạ độ mockup) + cỡ / opacity CUỐI để hoạt cảnh trả về đúng. */
    _rect: function (P, sp) {
        var cs = sp.getContentSize(), s = this._s, sx = sp.getScaleX(), sy = sp.getScaleY();
        var w = cs.width * sx * s, h = cs.height * sy * s;
        return { x: this._ox + P.x * s - w / 2, y: this._top - P.y * s - h / 2, w: w, h: h, node: sp,
                 sx: sx, sy: sy, op: sp.getOpacity() };
    },

    /** Gắn mảnh vào gốc tại tâm P (toạ độ mockup), trả vùng chạm theo toạ độ màn. */
    _place: function (sp, P, z) {
        sp.setPosition(P.x, -P.y);
        this._root.addChild(sp, z);
        return this._rect(P, sp);
    },

    /**
     * Một hộp kỷ lục: icon bên trái, nhãn nhỏ trên, con số to dưới (mockup: chữ kem viền nâu trên gỗ sẫm).
     *
     * @param icon  'crown' cho kỷ lục điểm, 'tile' cho ô cao nhất (khối đúng màu bậc đó — thứ người chơi đã học thuộc
     *              trong ván: nhìn màu là biết mình đang ở bậc nào mà chưa cần đọc số)
     * @param val   chuỗi đã định dạng sẵn; truyền '-' khi chưa có kỷ lục
     * Trả { grp (nhóm tâm P), lbl (con số), to (số để đếm lên, 0 = không đếm), pow2 }.
     */
    _statChip: function (P, icon, label, val, tile) {
        var k = 1 / G2_ART_S, A = G2_ART.chip;
        var grp = new cc.Node();
        grp.setPosition(P.x, -P.y);
        grp.setCascadeOpacityEnabled(true);
        this._root.addChild(grp, 3);
        grp.addChild(g2Sp('chip'), 3);
        var x0 = -A.w * k / 2;
        var ic = icon === 'crown' ? g2SpH('crown', 40) : g2SpW(g2TileFrame(tile || 2), 46);
        ic.setPosition(x0 + 52, 0);
        grp.addChild(ic, 4);
        var tx = x0 + 88 + (A.w * k - 88 - 16) / 2;
        var cap = g2Txt(label, 20, G2_C.capt, 2);
        cap.setPosition(tx, 16);
        grp.addChild(cap, 4);
        var v = g2Txt(val, g2FitSize(val, A.w * k - 110, 36, 18), G2_C.cream, 2);
        v.setPosition(tx, -12);
        grp.addChild(v, 4);
        return { grp: grp, lbl: v, to: /^\d+$/.test(val) ? +val : 0, pow2: icon === 'tile' };
    },

    // ══ HOẠT CẢNH (anh 05/11, hằng ở G2_FX) ═════════════════════════════
    //
    // VÀO SẢNH (intro): nút < ? bung -> logo rơi xuống nảy nhẹ + loé -> biển CHOOSE YOUR BOARD trồi lên -> bốn thẻ bung so
    // le, khối trong bàn nhỏ bung lan chéo -> hai hộp kỷ lục trượt vào từ hai bên, số đếm lên -> PLAY bung (~0,9 s).
    // ĐỔI THẺ (dựng lại): chỉ thẻ vừa chọn nảy + khối của nó nảy một lượt + hai hộp kỷ lục nảy nhẹ, đếm lại.
    // VÒNG LẶP NHẸ (cả hai): PLAY thở + thỉnh thoảng loé; logo nhún lên xuống + loé; quầng thẻ đang chọn sáng nhịp; cứ
    // G2_FX.lbHop giây một khối của bàn đang chọn nảy một nhịp.
    // Không chặn chạm: vùng chạm đã tính theo toạ độ CUỐI (_rect) trước khi dời; chạm thẻ giữa intro là dựng lại ngay
    // (gốc cũ gỡ kèm mọi action của nó).

    _fxRun: function (fx, intro) {
        var F = G2_FX, self = this, root = this._root, i, j, t;

        // ── nút < ? ──
        if (intro) {
            if (this._btnBack) g2FxPop(this._btnBack.node, 0);
            g2FxPop(this._btnHelp.node, F.lbStep);
        }

        // ── logo: rơi xuống nảy nhẹ, loé, rồi nhún ──
        var logo = fx.logo, lp = logo.getPosition(), lo = logo.getOpacity();
        var bob = function () {
            logo.runAction(cc.repeatForever(cc.sequence(
                cc.moveTo(F.lbBob, lp.x, lp.y + F.lbBobY).easing(cc.easeSineInOut()),
                cc.moveTo(F.lbBob, lp.x, lp.y).easing(cc.easeSineInOut()))));
        };
        if (intro) {
            logo.setPosition(lp.x, lp.y + F.lbLogoDrop);
            logo.setOpacity(0);
            logo.runAction(cc.sequence(
                cc.spawn(cc.moveTo(F.lbLogo, lp.x, lp.y).easing(cc.easeBackOut()), cc.fadeTo(0.15, lo)),
                cc.callFunc(bob)));
        } else bob();
        var ls = g2FxShine(logo, 'logo');
        if (ls) g2FxFlash(ls, 170, F.lbFlash + 1.1, intro ? F.lbLogo - 0.06 : 1.4);

        // ── biển CHOOSE YOUR BOARD + chữ trồi lên ──
        if (intro) {
            var rise = function (nd) {
                var p = nd.getPosition(), o = nd.getOpacity();
                nd.setPosition(p.x, p.y - F.lbPlankRise);
                nd.setOpacity(0);
                nd.runAction(cc.sequence(cc.delayTime(F.lbPlank), cc.spawn(
                    cc.moveTo(0.3, p.x, p.y).easing(cc.easeBackOut()), cc.fadeTo(0.15, o))));
            };
            rise(fx.plank);
            rise(fx.pt);
        }

        // ── bốn thẻ ──
        this._fxTiles = [];
        for (i = 0; i < fx.cards.length; i++) {
            var c = fx.cards[i], n = c.n, tl;
            t = F.lbCard + i * F.lbStep;
            if (intro) {
                g2FxPop(c.grp, t);
                // khối bung lan theo đường chéo từ góc trên-trái (hàng 0 của bàn là hàng DƯỚI)
                for (j = 0; j < c.tiles.length; j++) {
                    tl = c.tiles[j];
                    g2FxPop(tl.sp, t + F.lbTile + ((n - 1 - tl.r) + tl.c) * F.lbTileStep, 0.3, 1.15, 0.16);
                }
            } else if (c.on) {
                g2FxPop(c.grp, 0, 0.92, 1.05, 0.22);
                for (j = 0; j < c.tiles.length; j++) {
                    tl = c.tiles[j];
                    this._hop(tl, 0.05 + ((n - 1 - tl.r) + tl.c) * 0.02);
                }
            }
            if (c.on) {
                this._fxTiles = c.tiles;
                var gs = g2FxShine(c.glow, 'card_on');
                if (gs) g2FxPulse(gs, F.lbGlowHi, F.lbGlow, intro ? t + F.item : 0.25);
            }
        }

        // ── hai hộp kỷ lục: trượt vào từ hai bên, số đếm lên ──
        for (i = 0; i < fx.chips.length; i++) {
            var ch = fx.chips[i], g = ch.grp, gp = g.getPosition(), go = g.getOpacity();
            var d0 = intro ? F.lbChip + i * F.lbStep : 0;
            if (intro) {
                g.setPosition(gp.x + (i ? 1 : -1) * F.lbChipSlide, gp.y);
                g.setOpacity(0);
                g.runAction(cc.sequence(cc.delayTime(d0), cc.spawn(
                    cc.moveTo(0.32, gp.x, gp.y).easing(cc.easeBackOut()), cc.fadeTo(0.16, go))));
            } else {
                g2FxPop(g, 0, 0.94, 1.03, 0.2);
            }
            if (ch.to > 0) g2FxCount(ch.lbl, ch.to, d0 + 0.1, intro ? F.count : 0.35, ch.pow2);
        }

        // ── PLAY: bung, rồi thở + thỉnh thoảng loé ──
        var pb = this._btnPlay, pn = pb.node, pAt = intro ? F.lbPlay : 0;
        if (intro) g2FxPop(pn, pAt);
        g2FxBreath(pn, pb.sx, pb.sy, intro ? pAt + F.item + 0.05 : 0);
        var ps = g2FxShine(pn, 'play');
        if (ps) g2FxFlash(ps, 150, F.lbFlash, intro ? pAt + F.item + 0.7 : 0.9);

        // ── một khối của bàn đang chọn nảy mỗi lbHop giây (repeatForever ngoài cùng, chạy trên gốc) ──
        this._hopLast = -1;
        root.runAction(cc.repeatForever(cc.sequence(cc.delayTime(F.lbHop), cc.callFunc(function () {
            var ts = self._fxTiles, n2 = ts ? ts.length : 0;
            if (n2 < 1) return;
            var q = Math.floor(Math.random() * n2);
            if (q === self._hopLast && n2 > 1) q = (q + 1) % n2;
            self._hopLast = q;
            self._hop(ts[q], 0);
        }))));
    },

    /** Một khối của bàn nhỏ nảy một nhịp rồi về ĐÚNG cỡ gốc (tl.b, ghi lúc dựng). */
    _hop: function (tl, delay) {
        var sp = tl.sp, b = tl.b;
        sp.stopAllActions();
        sp.setScale(b);
        sp.setOpacity(255);
        var a = cc.sequence(cc.scaleTo(0.1, b * 1.2).easing(cc.easeSineOut()),
                            cc.scaleTo(0.22, b).easing(cc.easeBackOut()));
        sp.runAction(delay > 0 ? cc.sequence(cc.delayTime(delay), a) : a);
    },

    // ══ HÀNH ĐỘNG ═════════════════════════════════════════════════════

    _select: function (n) {
        if (n === this._sel) { this._play(); return; }   // chạm lại thẻ đang chọn = vào chơi
        this._sel = n;
        G2Profile.setSize(n);
        this._build(false);
    },

    /**
     * Vào chơi — nhưng lần đầu tiên thì chèn tutorial vào giữa.
     *
     * Chèn ở ĐÂY chứ không phải lúc mở sảnh: bật tutorial ngay khi vừa mở game là chặn
     * người chơi trước cả khi họ kịp nhìn thấy game trông thế nào. Bấm Play rồi mới đọc
     * thì đó là lúc họ đã tự nguyện bước vào ván chơi.
     */
    _play: function () {
        if (!G2Profile.tutorialDone()) { this._openTutorial(); return; }
        if (this._scene && this._scene.startGame) this._scene.startGame(this._sel);
    },

    _openTutorial: function () {
        if (this._tut) return;
        var self = this;
        this._tut = new Game2048Tutorial(function () {
            self._tut = null;
            if (self._scene && self._scene.startGame) self._scene.startGame(self._sel);
        });
        this.addChild(this._tut, 100);
    },

    /** Nút "?": xem lại hướng dẫn, xem xong thì Ở LẠI sảnh chứ không vào chơi. */
    _openTutorialOnly: function () {
        if (this._tut) return;
        var self = this;
        this._tut = new Game2048Tutorial(function () { self._tut = null; });
        this.addChild(this._tut, 100);
    },

    /**
     * Nhấn nút: co lại một nhịp cho tay biết đã ăn. Dừng hoạt cảnh đang chạy trên nút (bung / thở) và nhún quanh cỡ GỐC
     * ghi lúc dựng — đọc getScale() giữa nhịp thở là nhún quanh cỡ lưng chừng. Nút thở (PLAY) thở lại sau nhịp nhún.
     */
    _tap: function (b) {
        if (!b || !b.node) return;
        var n = b.node, sx = b.sx, sy = b.sy;
        n.stopAllActions();
        n.setOpacity(b.op);
        n.setScale(sx, sy);
        var acts = [cc.scaleTo(0.06, sx * 0.92, sy * 0.92), cc.scaleTo(0.08, sx, sy)];
        if (b.breath) acts.push(cc.callFunc(function () { g2FxBreath(n, sx, sy, 0); }));
        n.runAction(cc.sequence(acts));
    },

    // ══ INPUT ═════════════════════════════════════════════════════════

    _hit: function (b, x, y) {
        return b && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
    },

    _setupInput: function () {
        var self = this;

        var touch = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function () { return !self._tut && !self._g2Leave; },
            onTouchEnded: function (t) {
                if (self._tut || self._g2Leave) return;     // tutorial / popup tự nuốt chạm, đây chỉ là chốt hai
                var loc = t.getLocation(), i;
                if (self._hit(self._btnBack, loc.x, loc.y)) { g2LeavePopup(self); return; }
                if (self._hit(self._btnHelp, loc.x, loc.y)) { self._tap(self._btnHelp); self._openTutorialOnly(); return; }
                if (self._hit(self._btnPlay, loc.x, loc.y)) { self._tap(self._btnPlay); self._play(); return; }
                for (i = 0; i < self._cards.length; i++) {
                    if (self._hit(self._cards[i], loc.x, loc.y)) {
                        self._select(self._cards[i].n);
                        return;
                    }
                }
            }
        });
        cc.eventManager.addListener(touch, this);

        var kb = cc.EventListener.create({
            event: cc.EventListener.KEYBOARD,
            // Back cứng của Android chỉ xuống tới JS ở nhánh ACTION_UP, tức
            // onKeyReleased. Bắt ở onKeyPressed là không bao giờ nổ.
            onKeyReleased: function (key, ev) {
                if (key !== cc.KEY.escape && key !== cc.KEY.back &&
                    key !== cc.KEY.backspace) return;
                // Listener bàn phím KHÔNG nuốt sự kiện như listener chạm, nên khi
                // tutorial đang mở thì cả hai cùng nhận phím back — không chặn ở đây
                // là một nhát back vừa đóng tutorial vừa mở popup rời game.
                if (self._tut) return;
                if (ev && ev.stopPropagation) ev.stopPropagation();
                g2LeavePopup(self);      // đang mở thì đóng (back lần hai)
            }
        });
        cc.eventManager.addListener(kb, this);
    }
});
