// FILE: src/jsGames/SandHaul/SHLobby.js
/**
 * Sảnh Sky Sand: Airport Jam — phương án B2a (anh 16/11: "Sảnh dùng phương án B, nhưng bên dưới đường băng mô phỏng máy bay
 * đâm ngược/xuôi mô tả cảnh tắc đường"; mockup sg-art6-tmp/xem/sanh_B2a.png). Từ trên xuống:
 *   - nút back / ví xu / nút cài đặt neo đỉnh (POS home_*, 'T'); gói test có nút CHEAT;
 *   - logo (khung `logo` sh_home) giữa trời, nhún nhẹ + lấp lánh;
 *   - ĐƯỜNG BĂNG NGANG TO (vẽ trong nền bg_home2): máy bay cất cánh to (khung tk_<màu> sh_lobby, nhìn ngang hướng phải, thùng
 *     đầy cát) lăn vào từ trái -> chạy đà (bụi bánh, vệt gió) -> nghếch mũi -> nhấc bánh (thu bánh, bóng ở lại mặt đất mờ
 *     dần) -> bay lên nhỏ dần ra phải, khuất sau logo; đèn biên đường băng (lob_glow) sáng đuổi trái -> phải;
 *   - SÂN KẸT dưới đường băng (nền vẽ sân trống): máy bay taxi9 (5 hướng + lật, 9 màu, bánh wheel9, bóng shadow10) đặt theo
 *     BẢNG SHLobby.JAM_SET (= JAM kiểu B2a sân chật hoặc JAM_B kiểu B2b ngã ba) — mũi quay đủ hướng, chạm đuôi / chạm mũi;
 *     cứ 2-4 s một chiếc nhích lên đụng chiếc khác: sao bonk + chiếc bị đụng nhún, rồi lùi về;
 *   - nút xanh "LEVEL N ▶" + nút "LEVELS" (popup chọn màn) dưới sân kẹt.
 *
 * Khung: stage K = min(rộng / 1080, cao / 1620) (popup chung khung 1620 như màn chơi). Bố cục sảnh vẽ cho khung 1920
 * (nền bg_home2 hàng 0 = đỉnh màn 1920): máy cao hơn 1920 -> nửa phần dư kéo trời (dải SKY nền), cả khối xuống theo, nửa kia
 * là nhựa trơn lặp (dải FILL) quanh cụm nút (cụm nút nằm GIỮA khoảng trống dưới sân kẹt, như _btnDrop cũ); máy thấp hơn
 * -> cả khối co đều s (nền co dọc s, ngang giữ kín bề rộng màn), tối thiểu S_MIN.
 */
var SHLobby = cc.Layer.extend({
    ctor: function (scene) {
        this._super();
        this.scene = scene;
        var ws = cc.winSize;
        SHArt.need('home');
        this.K = Math.min(ws.width / 1080, ws.height / 1620);
        this.HH = ws.height / this.K;
        // TY: đỉnh vùng an toàn (dưới tai thỏ / lỗ camera - SHArt.safeTop): HUD trên (back / ví / bánh răng / cheat) đo từ TY,
        // nền + khối giữa vẫn theo HH
        this.ST = SHArt.safeTop(this.HH); this.TY = this.HH - this.ST;
        this.SX = (ws.width / this.K - 1080) * 0.5;
        this._layout();
        SHArt.setStageScale(this.K);
        this.stage = new cc.Node();
        this.stage.setScale(this.K);
        this.stage.setPosition(this.SX * this.K, 0);
        this.addChild(this.stage);
        this.pops = [];
        var K2 = Math.min(ws.width / 1080, ws.height / 1620), ps = new cc.Node();
        ps.setScale(K2);
        this.ui = { stage: ps, K: K2, HH: ws.height / K2, SX: (ws.width / K2 - 1080) * 0.5, pops: this.pops, _toast: null };
        ps.setPosition(this.ui.SX * K2, 0);
        this.addChild(ps, 10);
        this.btns = [];
        this._down = null;
        this._t = 0;
        this._build();
        var self = this;
        cc.eventManager.addListener(cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (t) { return self._touch('began', t.getLocation()); },
            onTouchMoved: function (t) { self._touch('moved', t.getLocation()); },
            onTouchEnded: function (t) { self._touch('ended', t.getLocation()); }
        }), this);
        this.scheduleUpdate();
        this._sparkT = 1.2;
        SHSound.music(true, 'lobby');
    },

    /**
     * Bố cục theo cao stage HH: bs = tỉ lệ khối (1 khi HH >= 1920), T = phần trời kéo thêm (px stage, đỉnh khối lùi xuống T),
     * kx = giãn ngang nền (kín bề rộng màn), cụm nút: tâm nút LEVEL (y xuống) _btnY.
     */
    _layout: function () {
        var G = SHArt.GEO.lobby ? SHArt.GEO.lobby.bg : null, HH = this.HH, L = SHLobby;
        this.BG = G;
        this.SB = G ? G.bands.scene[1] : 1470;                       // đáy khối cảnh (hàng nền): dưới là nhựa trơn
        var P = SHArt.pos('home_play'), Lv = SHArt.pos('home_levels');
        var aP = SHArt.at('home_play', 1620), aL = SHArt.at('home_levels', 1620);
        this.cTop = P[2] - aP.h * 0.5;                                // cụm nút (khung 1620 cũ): đỉnh nút LEVEL ... đáy nút LEVELS
        this.CH = (Lv[2] + aL.h * 0.5) - this.cTop;
        this.bs = Math.max(L.S_MIN, Math.min(1, (HH - L.GAP_MIN - L.BOT_MIN) / (this.SB + this.CH)));
        this.T = Math.max(0, HH - L.REF) * L.SKY_SHARE;
        this.kx = Math.max(this.bs, (1080 + 2 * this.SX) / 1080);
        var top = this.T + this.SB * this.bs, free = HH - top - this.CH * this.bs;
        this.cY = top + Math.max(L.GAP_MIN * 0.5, free * L.BTN_SPLIT);      // đỉnh cụm nút (y xuống, stage)
    },

    /** x / y (cocos, lên) trên stage của toạ độ khung sảnh 1920 (x 1080, y XUỐNG) trong khối co giãn. */
    _x: function (x) { return 540 + (x - 540) * this.kx; },
    _y: function (y) { return this.HH - (this.T + y * this.bs); },
    /** y (cocos) của toạ độ cụm nút (khung 1620 cũ, y xuống) — cụm dời về đỉnh cumY, co s. */
    _yBtn: function (y) { return this.HH - (this.cY + (y - this.cTop) * this.bs); },

    /**
     * Nền bg_home2: dải SKY kéo dọc (phần trời thêm T) -> khối cảnh (hàng 0 .. SB, co dọc s, giãn ngang kx) -> lặp dải nhựa
     * trơn FILL tới đáy màn.
     */
    _bg: function () {
        var st = this.stage, HH = this.HH, G = this.BG, s = this.bs, kx = this.kx, T = this.T, F = 'bg_home2.webp';
        if (!G) return;
        function band(y0, y1, top, ky) {
            var sp = SHArt.strip(F, y0, y1);
            sp.setAnchorPoint(0.5, 1);
            sp.setScale(kx, ky);
            sp.setPosition(540, HH - top);
            st.addChild(sp, 0);
        }
        var SK = G.bands.sky, FI = G.bands.fill;
        if (T > 0.5) band(SK[0], SK[1], 0, (T + 2) / (SK[1] - SK[0]));
        band(0, this.SB, T, s);
        // dải nhựa lặp: mỗi miếng bắt đầu cao hơn 1 px + dài thêm 2 px màn, đè miếng trên / thò qua đáy (không hở hàng đen)
        var y = T + this.SB * s, fh = (FI[1] - FI[0]) * s, IH = (G.size && G.size[1]) || FI[1];
        while (y < HH - 0.5) {
            var h = Math.min(fh, HH - y);
            band(FI[0], FI[0] + Math.min(IH - FI[0], Math.max(1, (h + 2) / s)), y - 1, s);
            y += h;
        }
    },

    _build: function () {
        var st = this.stage, HH = this.HH, self = this, S = SHSave.get(), s = this.bs;
        this._bg();
        this._lights();
        this._jam();
        this._takeoff();
        // logo
        var LG = SHLobby.LOGO, P = SHArt.pos('home_logo');
        this.logo = SHArt.sprite(P[0], LG[2] * s);
        this.logo.setPosition(this._x(LG[0]), this._y(LG[1]));
        st.addChild(this.logo, 30);
        SHFx.popIn(this.logo, 0.05, 0.5, this.logo._sx);
        this.logo.runAction(cc.sequence(cc.delayTime(0.7), cc.callFunc(function () {       // logo nhún nhẹ
            SHFx.bob(self.logo, SHLobby.BOB_PX * s, 1.7);
        })));
        var TY = this.TY, back = SHArt.put(st, 'home_back', 40, TY);
        var bb = this._btn(back, 'home_back', function () { self.scene.exitGame(); });
        // App "một game" trên iOS: không được rời game -> ẩn back (về danh sách game), on = false để hitList bỏ qua (anh 11/12)
        if (typeof GameUtils !== 'undefined' && typeof GameUtils.canLeaveGame === 'function' && !GameUtils.canLeaveGame()) {
            back.setVisible(false);
            bb.on = false;
        }
        this.coin = SHArt.put(st, 'home_coin', 40, TY);
        this.coinLabel = SHArt.text(st, 'home_coin', SHText.num(S.coins), 41, TY);
        var set = SHArt.put(st, 'home_gear', 40, TY);
        this._btn(set, 'home_gear', function () { SHPopups.settings(self.ui); });
        // cụm nút dưới sân kẹt
        this.blank = SHArt.has('btn_play_blank');     // nút không nướng chữ LEVEL (Codex 17/11) -> ghi "LEVEL n" một nhãn
        this.play = this._putBtn('home_play', 40, this.blank ? 'btn_play_blank' : null);
        var TL = SHArt.TEXT.home_level;
        this.playLabel = SHArt.label(String(S.level), TL[2] * s);
        this.playLabel.setPosition(540 + (TL[0] - 540) * s, this._yBtn(TL[1]));
        st.addChild(this.playLabel, 41);
        this._fitPlay(S.level);
        this._btnBox(this.play, this._boxBtn('home_play'), function () { self.scene.startLevel(SHSave.get().level); });
        SHFx.popIn(this.play, 0.35, 0.6, this.play._sx);
        this.play.runAction(cc.sequence(cc.delayTime(0.8), cc.callFunc(function () {
            SHFx.breathe(self.play, self.play._sx, 1.04, 0.75);
        })));
        this.levels = this._putBtn('home_levels', 40);
        this._btnBox(this.levels, this._boxBtn('home_levels'), function () { self._openLevels(); });
        SHFx.popIn(this.levels, 0.5, 0.6, this.levels._sx);
        if (SHCheat.on()) {
            SHArt.need('pop');                        // btn_blue_blank ở trang popup: mở app vào sảnh ngay thì chưa nạp (nút mất nền, không bấm được)
            var cb = SHArt.put(st, 'cheat_home', 50, TY), A = SHArt.at('cheat_home', TY), t = SHArt.label(SHText.cheat, 34);
            t.setPosition(A.x, A.y + 3);
            st.addChild(t, 51);
            this._btn(cb, 'cheat_home', function () { self._openCheat(); });
        }
        this.fx = new cc.Node();
        st.addChild(this.fx, 45);
        this._coins = S.coins;
    },

    /** Nút của cụm (POS khung 1620: x, tỉ lệ) dời theo cụm, co s. */
    /**
     * Số màn trên nút LEVEL ▶ (anh 17/11: "text level trên button bị đè khi level cao" — LEVEL104 dính chữ + đè ▶): số nằm
     * trong khe PLAY_GAP giữa chữ LEVEL và ▶ (nướng trong btn_play), giữ tâm mockup khi vừa, rộng quá thì thu nhỏ cho vừa khe.
     */
    _fitPlay: function (lv) {
        var l = this.playLabel, s = this.bs, TL = SHArt.TEXT.home_level, G = this.blank ? SHLobby.PLAY_TEXT : SHLobby.PLAY_GAP;
        l.setText(this.blank ? SHText.fmt(SHText.level, lv) : String(lv));
        l.setScale(1);
        var g0 = 540 + (G[0] - 540) * s, g1 = 540 + (G[1] - 540) * s, w = l.textW(), k = Math.min(1, (g1 - g0) / Math.max(1, w));
        l.setScale(k);
        w *= k;
        // nút trơn: "LEVEL n" giữa vùng chữ; nút cũ: số giữ tâm mockup, kẹp trong khe LEVEL / ▶
        l.setPositionX(this.blank ? (g0 + g1) * 0.5 : Math.max(g0 + w / 2, Math.min(g1 - w / 2, 540 + (TL[0] - 540) * s)));
    },

    _putBtn: function (key, z, frame) {
        var P = SHArt.pos(key), n = SHArt.sprite(frame || P[0], P[3] * this.bs);
        n.setPosition(540 + (P[1] - 540) * this.bs, this._yBtn(P[2]));
        this.stage.addChild(n, z);
        return n;
    },

    _boxBtn: function (key) {
        var P = SHArt.pos(key), A = SHArt.at(key, 1620);
        return { x: 540 + (P[1] - 540) * this.bs, y: this._yBtn(P[2]), w: A.w * this.bs, h: A.h * this.bs };
    },

    /** Popup chọn màn: màn <= màn đang tới chơi lại được (thắng màn cũ không lùi tiến độ: SHBoard chỉ tăng S.level). */
    _openLevels: function () {
        var self = this;
        SHPopups.levels(this.ui, {
            level: SHSave.get().level, max: SHLevels.count(),
            onGo: function (lv) { self.scene.startLevel(lv); }
        });
    },

    _btn: function (node, posKey, cb) { return this._btnBox(node, SHArt.at(posKey, this.TY), cb); },   // chỉ nút HUD trên

    _btnBox: function (node, A, cb) {
        var b = { node: node, x: A.x, y: A.y, w: A.w, h: A.h, cb: cb, on: true };
        this.btns.push(b);
        return b;
    },

    // ------------------------------------------------------------------ đèn biên đường băng
    /** lob_glow trên từng đèn của nền (GEO.lobby.bg.lights_top / lights_bot); độ sáng đặt mỗi khung ở _lightsTick. */
    _lights: function () {
        var G = this.BG, L = [], rows = G ? [G.lights_top, G.lights_bot] : [], i, j;
        if (!SHArt.has('lob_glow')) rows = [];
        for (i = 0; i < rows.length; i++) for (j = 0; j < rows[i].length; j++) {
            var p = rows[i][j], g = SHArt.sprite('lob_glow', SHLobby.GLOW_S * this.bs);
            g.setPosition(this._x(p[0]), this._y(p[1]));
            g.setOpacity(SHLobby.GLOW_IDLE);
            this.stage.addChild(g, 2);
            L.push({ n: g, x: p[0], op: -1, sc: 1 });
        }
        this.glows = L;
    },

    /**
     * Sóng sáng chạy trái -> phải dọc hai hàng đèn (chu kỳ (1080 + 2 x GLOW_W) / GLOW_V giây). Lúc máy bay rời đất (_tkPop đặt
     * this._lb): thêm vòng sáng DỒN từ chỗ nhấc bánh ra hai phía (GLOW_BURST: tốc độ px/s, rộng px, thời gian s, phóng to),
     * đèn trong vòng sáng hết cỡ + to lên, mờ dần theo thời gian.
     */
    _lightsTick: function () {
        var L = this.glows, W = SHLobby.GLOW_W, span = 1080 + 2 * W, p = (this._t * SHLobby.GLOW_V) % span - W, i;
        var B = this._lb, GB = SHLobby.GLOW_BURST, bt = B ? this._t - B.t0 : 0;
        if (B && bt > GB[2]) { this._lb = B = null; }
        for (i = 0; L && i < L.length; i++) {
            var k = Math.max(0, 1 - Math.abs(L[i].x - p) / W), kb = 0;
            if (B) kb = Math.max(0, 1 - Math.abs(Math.abs(L[i].x - B.x) - bt * GB[0]) / GB[1]) * (1 - bt / GB[2]);
            var kk = Math.max(k * k * (3 - 2 * k), Math.min(1, kb * 1.4));
            var op = Math.round(SHLobby.GLOW_IDLE + (255 - SHLobby.GLOW_IDLE) * kk), sc = 1 + GB[3] * kb;
            if (op !== L[i].op) { L[i].op = op; L[i].n.setOpacity(op); }
            if (Math.abs(sc - L[i].sc) > 0.005) { L[i].sc = sc; L[i].n.setScale(SHLobby.GLOW_S * this.bs * sc); }
        }
    },

    // ------------------------------------------------------------------ sân kẹt
    /**
     * Máy bay taxi9 đứng kẹt theo bảng SHLobby.JAM_SET: [x, y, hướng, lật, màu, đụng] — (x, y) = điểm ĐẤT (khung sảnh 1920,
     * y xuống), hướng 'r' | 'ur' | 'dr' | 'u' | 'd' (+ lật = trái), đụng = chỉ số chiếc nó nhích lên đụng (-1 = không).
     * Cây node như SHBoard._taxiGroup: node (tâm khối, cao h trên đất) > grp (lật / bù cỡ t9k) > bánh (z 0) + thân (z 1);
     * bóng shadow10_t_<hướng> nằm lớp riêng dưới mọi thân.
     */
    _jam: function () {
        var J = SHLobby.JAM_SET || [], T9 = SHArt.GEO.taxi9, i;
        this.jam = [];
        this._bkT = 2.2;
        this._bkLast = -1;
        this._fgT = SHLobby.FIDGET_GAP[0];
        if (!T9 || !SHArt.has('taxi9_r_red')) return;
        this.jamShadow = new cc.Node();                 // bóng (dưới mọi thân) > thân (z theo y: hàng dưới đè hàng trên) > sao bonk
        this.stage.addChild(this.jamShadow, 6);
        this.jamNode = new cc.Node();
        this.stage.addChild(this.jamNode, 7);
        this.jamFx = new cc.Node();
        this.stage.addChild(this.jamFx, 8);
        for (i = 0; i < J.length; i++) this.jam.push(this._jamPlane(J[i]));
    },

    _jamPlane: function (r) {
        var T9 = SHArt.GEO.taxi9, key = r[2], fl = !!r[3], G = T9.o[key], sq = T9.sq[key], W = T9.wheel[0];
        var A = SHBoard.t9anc(key), k = SHBoard.t9k(key), gx = A[0], gy = A[1] - A[2], i;
        var sc = (r.length > 6 && r[6] > 0 ? r[6] : SHLobby.JAM_SC) * this.bs, rot = r.length > 7 ? (r[7] || 0) : 0;
        var node = new cc.Node(), grp = new cc.Node();
        grp.setScale(fl ? -k : k, k);
        node.addChild(grp, 0);
        var sp = SHArt.sprite('taxi9_' + key + '_' + r[4]);
        sp.setAnchorPoint(0.5, 0);
        sp.setPosition(-gx, -gy - A[2]);
        grp.addChild(sp, 1);
        for (i = 0; i * 2 < G[11].length && i < 3; i++) {
            var wp = new cc.Node(), ws = SHArt.sprite('wheel9');
            wp.addChild(ws, 0);
            wp.setPosition(G[11][2 * i] - gx, G[11][2 * i + 1] - gy - A[2]);
            wp.setScale(W * sq[0], W * sq[1]);
            wp.setRotation(sq[2]);
            grp.addChild(wp, 0);
        }
        var X = this._x(r[0]), Y = this._y(r[1]);
        node.setScale(sc);
        node.setRotation(rot);                          // nghiêng nhỏ (độ, cùng chiều kim đồng hồ) quanh tâm khối
        node.setPosition(X, Y + A[2] * sc);
        this.jamNode.addChild(node, Math.round(r[1]));
        var o = { node: node, grp: grp, k: k, fl: fl, key: key, x0: X, y0: Y + A[2] * sc, sc: sc, to: r.length > 5 ? r[5] : -1,
                  busy: false, hdg: SHBoard.t9hdg(key, fl) - rot, len: G[10] * k * sc, sh: null, rot: rot,
                  body: sp, ph: Math.random() * Math.PI * 2, pw: Math.PI * 2 / (SHLobby.JAM_BREATH[1] + Math.random() * SHLobby.JAM_BREATH[2]) };
        this._jamShadow(o, X, Y);
        return o;
    },

    /** Bóng đổ đứng yên dưới máy bay kẹt (như SHBoard._shTaxi lúc đứng, không nhấc). */
    _jamShadow: function (o, bx, by) {
        var S = SHArt.GEO.shadow10, nm = 'shadow10_t_' + o.key, F = S ? S.f[nm] : null;
        if (!F || !SHArt.has(nm)) return;
        var sh = SHArt.sprite(nm), cs = sh.getContentSize(), A = SHBoard.t9anc(o.key), kk = o.k, s = o.sc;
        sh.setAnchorPoint(F[2] / F[0], 1 - F[3] / F[1]);
        var fx = F[0] / Math.max(1, cs.width), fy = F[1] / Math.max(1, cs.height);
        var lx = (o.fl ? A[0] : -A[0]) * kk * s, ly = (A[2] - kk * A[1]) * s;
        // bóng xoay cứng cùng máy bay quanh tâm khối (gốc node)
        var px = lx + S.tx[0] * kk * s, py = ly - S.tx[1] * kk * s - A[2] * s, ra = (o.rot || 0) * Math.PI / 180;
        var qx = px * Math.cos(ra) + py * Math.sin(ra), qy = -px * Math.sin(ra) + py * Math.cos(ra);
        o.shx = o.x0 + qx;
        o.shy = o.y0 + qy;
        sh.setPosition(o.shx, o.shy);
        sh.setRotation(o.rot || 0);
        sh.setScale((o.fl ? -1 : 1) * s * kk * fx, s * kk * fy);
        sh.setOpacity(S.tx[2]);
        this.jamShadow.addChild(sh, 0);
        o.sh = sh;
    },

    /** Một cú đụng: chọn chiếc có `đụng` (không lặp chiếc vừa rồi), nhích theo hướng mũi, chạm -> sao bonk + chiếc kia nhún. */
    _bonk: function () {
        var J = this.jam, cand = [], i;
        for (i = 0; i < J.length; i++) {
            var o = J[i];
            if (o.to >= 0 && o.to < J.length && !o.busy && !J[o.to].busy && i !== this._bkLast) cand.push(i);
        }
        if (!cand.length) return;
        var ia = cand[Math.floor(Math.random() * cand.length)], a = J[ia], b = J[a.to], self = this;
        this._bkLast = ia;
        a.busy = b.busy = true;
        var rad = a.hdg * Math.PI / 180, vx = Math.cos(rad), vy = Math.sin(rad), d = SHLobby.NUDGE * this.bs;
        var nose = { x: a.x0 + vx * (a.len * 0.5 + d), y: a.y0 + vy * (a.len * 0.5 + d) };
        var FX9 = SHArt.GEO.taxi9.fx;
        SHFx.anim(this.jamFx, FX9.dust, a.x0 - vx * a.len * 0.45, a.y0 - vy * a.len * 0.45 - 20 * this.bs, 0, 0.38 * this.bs,
                  0.06, 0, vx > 0, -vx * 16, 4);
        a.node.stopAllActions();
        if (a.sh) {                                     // bóng nhích theo
            a.sh.stopAllActions();
            a.sh.runAction(cc.sequence(cc.moveTo(SHLobby.NUDGE_T, cc.p(a.shx + vx * d, a.shy + vy * d)).easing(cc.easeIn(2)),
                                       cc.delayTime(0.12),
                                       cc.moveTo(SHLobby.BACK_T, cc.p(a.shx, a.shy)).easing(cc.easeSineInOut())));
        }
        a.node.runAction(cc.sequence(
            cc.moveTo(SHLobby.NUDGE_T, cc.p(a.x0 + vx * d, a.y0 + vy * d)).easing(cc.easeIn(2)),
            cc.callFunc(function () {
                SHFx.anim(self.jamFx, FX9.bonk, nose.x, nose.y, 1, 0.62 * self.bs, 0.06, 0, false, 0, 6);
                SHFx.squash(a.grp, a.fl ? -a.k : a.k, a.k);
                SHFx.squash(b.grp, b.fl ? -b.k : b.k, b.k);
                b.node.stopAllActions();
                if (b.sh) {
                    b.sh.stopAllActions();
                    b.sh.runAction(cc.sequence(cc.moveTo(0.07, cc.p(b.shx + vx * 5 * self.bs, b.shy + vy * 5 * self.bs)),
                                               cc.moveTo(0.16, cc.p(b.shx, b.shy)).easing(cc.easeSineOut())));
                }
                b.node.runAction(cc.sequence(cc.moveTo(0.07, cc.p(b.x0 + vx * 5 * self.bs, b.y0 + vy * 5 * self.bs)),
                                             cc.moveTo(0.16, cc.p(b.x0, b.y0)).easing(cc.easeSineOut()),
                                             cc.callFunc(function () { b.busy = false; })));
                SHSound.play('bonk', SHLobby.BONK_VOL);
            }),
            cc.delayTime(0.12),
            cc.moveTo(SHLobby.BACK_T, cc.p(a.x0, a.y0)).easing(cc.easeSineInOut()),
            cc.callFunc(function () { a.busy = false; })
        ));
    },

    /**
     * Sân kẹt "còn sống" (anh 16/11): mỗi chiếc thở (thân giãn dọc JAM_BREATH[0] quanh đáy khung, bánh đứng yên) lệch pha / lệch
     * nhịp; cứ FIDGET_GAP giây một chiếc rảnh rung sốt ruột (lắc grp + nảy nhẹ, bóng nằm yên) — KHÔNG rung lúc máy bay đang
     * chạy đà / cất cánh (khoảnh khắc chính). Bonk như cũ.
     */
    _jamLife: function (dt) {
        var J = this.jam, B = SHLobby.JAM_BREATH, i;
        for (i = 0; i < J.length; i++) {
            var o = J[i], v;
            o.ph += dt * o.pw;
            v = Math.sin(o.ph);
            o.body.setScale(1 - B[0] * 0.4 * v, 1 + B[0] * v);
        }
        this._fgT -= dt;
        if (this._fgT > 0) return;
        this._fgT = SHLobby.FIDGET_GAP[0] + Math.random() * SHLobby.FIDGET_GAP[1];
        if (this.tk && this.tk.state >= 2) return;
        var cand = [];
        for (i = 0; i < J.length; i++) if (!J[i].busy) cand.push(J[i]);
        if (!cand.length) return;
        var a = cand[Math.floor(Math.random() * cand.length)], F = SHLobby.FIDGET, hp = F[1] * this.bs;
        a.busy = true;
        a.grp.runAction(cc.sequence(cc.rotateTo(0.06, F[0]), cc.rotateTo(0.08, -F[0]), cc.rotateTo(0.08, F[0] * 0.7),
                                    cc.rotateTo(0.08, -F[0] * 0.45), cc.rotateTo(0.07, 0),
                                    cc.callFunc(function () { a.busy = false; })));
        a.node.runAction(cc.sequence(cc.moveTo(0.1, cc.p(a.x0, a.y0 + hp)).easing(cc.easeSineOut()),
                                     cc.moveTo(0.11, cc.p(a.x0, a.y0)).easing(cc.easeSineIn()),
                                     cc.moveTo(0.08, cc.p(a.x0, a.y0 + hp * 0.4)).easing(cc.easeSineOut()),
                                     cc.moveTo(0.08, cc.p(a.x0, a.y0)).easing(cc.easeSineIn())));
    },

    // ------------------------------------------------------------------ máy bay cất cánh
    /**
     * Máy bay cất cánh to (tk_<màu>, sh_lobby): gốc node = điểm chạm đất của bánh SAU (trục nghếch mũi), thân + 2 bánh
     * wheel9 gắn ở 2 hốc bánh (GEO.lobby.tk[*].wells), bánh trong nút cha neo đỉnh bánh (thu bánh = bóp dọc cha). Mỗi màu MỘT
     * sprite tạo lần đầu, đổi màu = bật / tắt (không setSpriteFrame). Bóng lob_shadow lớp riêng trên mặt đường băng.
     */
    _takeoff: function () {
        var LB = SHArt.GEO.lobby;
        if (!LB || !SHArt.has('tk_red')) return;
        var f0 = LB.tk.tk_red, Wl = f0.wells, n = new cc.Node(), wr = SHLobby.TK_WHEEL_R, i;
        var rx = Wl[0][0], cy = Wl[0][2] + SHLobby.TK_WHEEL_DY, gyf = cy + wr;     // tâm bánh sau, điểm đất (px khung)
        var R = this.tk = { node: n, bodies: {}, body: null, wheels: [], n: 0, fw: f0.size[0], fh: f0.size[1], rx: rx, gyf: gyf,
                            cx: f0.size[0] * 0.5 - rx, fx2: Wl[Wl.length - 1][0] - rx, state: 0,
                            v: 0, lx: 0, ly: 0, wa: 0, ph: 0, rot: 0, tc: -1, hi: false, trT: 0, skT: 0, pi: 0 };
        for (i = 0; i < Wl.length; i++) {
            var wp = new cc.Node(), ws = SHArt.sprite('wheel9');
            ws.setPosition(0, -wr);
            ws.setScale(2 * wr / SHLobby.WHEEL9_D);
            wp.addChild(ws, 0);
            wp.setPosition(Wl[i][0] - rx, gyf - (Wl[i][2] + SHLobby.TK_WHEEL_DY) + wr);   // cha ở mép trên bánh (trong hốc)
            n.addChild(wp, 0);
            R.wheels.push({ p: wp, s: ws });
        }
        n.setVisible(false);
        this.stage.addChild(n, 20);
        var sh = SHArt.sprite('lob_shadow');
        sh.setVisible(false);
        this.stage.addChild(sh, 4);
        R.sh = sh;
        this.tkFx = new cc.Node();                      // dưới thân: bụi, vệt gió, vệt cát; trên thân (dưới logo): sao bung
        this.stage.addChild(this.tkFx, 19);
        this.tkTop = new cc.Node();
        this.stage.addChild(this.tkTop, 21);
        this.tkPool = {};
        // vệt cát nhiều màu: màu cát 8 màu (GEO.colors) pha trắng TK_SAND[4] cho dịu, xếp như cầu vồng logo
        var CO = SHArt.GEO.colors || {}, ORD = ['red', 'orange', 'yellow', 'green', 'teal', 'blue', 'purple', 'pink'], mx = SHLobby.TK_SAND[4];
        this.tkPal = [];
        for (i = 0; i < ORD.length; i++) {
            var hx = CO[ORD[i]] || 'ffffff', c3 = [0, 2, 4].map(function (j) { var v = parseInt(hx.substr(j, 2), 16); return Math.round(v + (255 - v) * mx); });
            this.tkPal.push(cc.color(c3[0], c3[1], c3[2]));
        }
        this._tkT = 0;
        this._tkCycle(1.2);
    },

    /**
     * Một lượt cất cánh (anh 16/11: "di chuyển và bay cảm xúc hơn, wow hơn"): lăn vào (thân nhún giảm xóc, bánh quay theo quãng
     * đường) -> phanh chúi mũi -> lùi nhún lấy đà -> BẬT đi + chạy đà (bụi dày dần, vệt gió + vệt tốc độ) -> nghếch mũi vượt nhẹ
     * (easeBackOut) -> RỜI ĐẤT: thân giãn dọc, sao bung + vòng sóng trên mặt đường + bụi toả hai bên + đèn biên dồn sáng từ chỗ
     * nhấc bánh -> bay đường cong bezier (nghếch theo hướng bay, vẫy cánh chào khi lướt sau logo, logo nhún chào lại) để lại vệt
     * cát nhiều màu lấp lánh -> ra khỏi màn bên phải. Chặng ngang nhân kx, dọc nhân bs (cùng hệ toạ độ logo / đường băng).
     */
    _tkCycle: function (delay) {
        var self = this, R = this.tk, n = R.node, s = this.bs, sc = SHLobby.TK_SC * s, i;
        var C = SHLobby.TK_COLORS, nm = C[R.n++ % C.length], b = R.bodies[nm];
        if (!b) {
            b = R.bodies[nm] = SHArt.sprite('tk_' + nm);
            b.setAnchorPoint(R.rx / R.fw, 1 - R.gyf / R.fh);
            n.addChild(b, 1);
        }
        if (R.body && R.body !== b) R.body.setVisible(false);
        b.setVisible(true);
        b.stopAllActions();
        b.setScale(1);
        b.setRotation(0);
        b.setPosition(0, 0);
        R.body = b;
        var GY = this._y(SHLobby.TK_GY), x0 = this._x(0) - (R.fw - R.rx) * sc - 30;
        n.stopAllActions();
        n.setPosition(x0, GY);
        n.setRotation(0);
        n.setScale(sc);
        n.setVisible(false);
        R.gy = GY;
        R.state = 0;
        R.v = 0; R.lx = x0; R.ly = GY; R.wa = 0; R.ph = 0; R.rot = 0; R.tc = -1; R.hi = false; R.trT = 0; R.skT = 0;
        for (i = 0; i < R.wheels.length; i++) {
            var w = R.wheels[i];
            w.p.stopAllActions();
            w.p.setScale(1, 1);
            w.s.stopAllActions();
            w.s.setRotation(0);                                                  // bánh quay theo quãng đường lăn (_tkTick)
        }
        var X = SHLobby.TK_X, k = this.kx, P = SHLobby.TK_PATH, WU = SHLobby.TK_WIND;
        n.runAction(cc.sequence(
            cc.delayTime(delay),
            cc.callFunc(function () { n.setVisible(true); R.state = 1; R.lx = n.getPositionX(); }),
            cc.moveTo(WU[0], cc.p(this._x(X[0]), GY)).easing(cc.easeSineOut()),     // lăn vào đầu đường băng
            cc.callFunc(function () {                                               // phanh chúi mũi -> nhún ngược ra sau
                b.runAction(cc.sequence(cc.rotateTo(0.1, WU[3]).easing(cc.easeSineOut()), cc.rotateTo(0.16, 0).easing(cc.easeSineInOut()),
                                        cc.scaleTo(WU[2], WU[4], WU[5]).easing(cc.easeSineOut())));
            }),
            cc.delayTime(0.26),
            cc.moveBy(WU[2], cc.p(-WU[1] * k, 0)).easing(cc.easeSineOut()),          // lùi lấy đà
            cc.callFunc(function () {                                               // bật đi
                R.state = 2;
                SHSound.play('takeoff', SHLobby.TK_VOL);
                b.runAction(cc.sequence(cc.scaleTo(0.1, WU[5], WU[4] + 0.12), cc.scaleTo(0.3, 1, 1).easing(cc.easeBackOut())));
                self._tkKick();
            }),
            cc.moveTo(SHLobby.TK_RUN_T, cc.p(this._x(X[1]), GY)).easing(cc.easeIn(2.2)),   // chạy đà
            cc.callFunc(function () { R.state = 3; }),
            cc.spawn(cc.moveBy(0.3, cc.p(X[2] * k, 0)), cc.rotateTo(0.3, -SHLobby.TK_PITCH[0]).easing(cc.easeBackOut())),   // nghếch mũi
            cc.callFunc(function () {                                                // rời đất
                R.state = 4;
                R.tc = 0;
                R.rot = SHLobby.TK_PITCH[0];
                for (var j = 0; j < R.wheels.length; j++) R.wheels[j].p.runAction(cc.scaleTo(0.3, 1, 0.02));   // thu bánh
                b.runAction(cc.sequence(cc.scaleTo(0.09, 0.96, 1.09), cc.scaleTo(0.32, 1, 1).easing(cc.easeBackOut())));
                self._tkPop();
            }),
            cc.spawn(cc.bezierBy(SHLobby.TK_CLIMB_T, [cc.p(P[0] * k, P[1] * s), cc.p(P[2] * k, P[3] * s), cc.p(P[4] * k, P[5] * s)]),
                     cc.scaleTo(SHLobby.TK_CLIMB_T, sc * SHLobby.TK_END_S)),
            cc.callFunc(function () { R.state = 0; n.setVisible(false); self._tkCycle(SHLobby.TK_REST[0] + Math.random() * SHLobby.TK_REST[1]); })
        ));
    },

    /**
     * Mỗi khung: tốc độ lăn (lọc) -> bánh quay đúng quãng đường + thân nhún giảm xóc theo tốc độ; bóng bám mặt đường; bụi bánh
     * dày dần theo tốc độ, vệt gió + vệt tốc độ lúc nhanh; lúc bay: nghếch theo hướng bay + vẫy cánh, vệt cát từ thùng.
     */
    _tkTick: function (dt) {
        var R = this.tk;
        if (!R) return;
        var n = R.node, sh = R.sh, s = this.bs, k = this.kx;
        if (!R.state) { if (sh.isVisible()) sh.setVisible(false); return; }
        var sc = n.getScaleX(), x = n.getPositionX(), y = n.getPositionY(), dx = x - R.lx, dy = y - R.ly;
        R.v += (Math.sqrt(dx * dx + dy * dy) / Math.max(dt, 1e-3) - R.v) * Math.min(1, dt * 12);
        var vf = Math.min(1, R.v / (SHLobby.TK_VMAX * k)), i;
        if (R.state <= 3) {
            R.wa += dx / (SHLobby.TK_WHEEL_R * sc) * 57.2958;
            for (i = 0; i < R.wheels.length; i++) R.wheels[i].s.setRotation(R.wa);
            R.ph += dt * Math.PI * 2 * (SHLobby.TK_BOUNCE[1] + SHLobby.TK_BOUNCE[2] * vf);
            R.body.setPosition(0, SHLobby.TK_BOUNCE[0] * vf * Math.sin(R.ph));
        } else {
            R.body.setPosition(0, R.body.getPositionY() * Math.max(0, 1 - dt * 10));
            R.tc += dt;
            if (dx > 0.01) {                                                     // nghếch theo hướng bay
                var PT = SHLobby.TK_PITCH, ang = Math.atan2(dy, dx) * 57.2958;
                R.rot += (Math.max(PT[0], Math.min(PT[1], ang * PT[2])) - R.rot) * Math.min(1, dt * 5);
            }
            var WG = SHLobby.TK_WAG, u = (R.tc - WG[0]) / WG[2], wag = 0;
            if (u > 0 && u < 1) wag = WG[1] * Math.sin(u * Math.PI * 2 * WG[3]) * Math.sin(u * Math.PI);
            n.setRotation(-(R.rot + wag));
            if (!R.hi && R.tc >= SHLobby.TK_HI) { R.hi = true; this._logoHi(); }
            R.trT -= dt;
            while (R.trT <= 0) { R.trT += SHLobby.TK_SAND[0]; this._sandPuff(); }
        }
        R.lx = x;
        R.ly = y;
        var lift = Math.max(0, Math.min(1, (y - R.gy) / (SHLobby.TK_LIFT_H * s)));
        var cxw = x + R.cx * sc;
        var ks = SHLobby.TK_SH_S * sc * (1 - 0.35 * lift);
        sh.setVisible(true);
        sh.setPosition(cxw + 30 * lift * s, R.gy + 2 * s);
        sh.setScale(ks, ks * 0.6);
        sh.setOpacity(Math.round(230 * (1 - lift)));
        var FX9 = SHArt.GEO.taxi9.fx, tp, rot = n.getRotation();
        if (R.state === 2 && vf > 0.5) {                                         // vệt tốc độ trên lưng / dưới bụng
            R.skT -= dt;
            if (R.skT <= 0) {
                R.skT = 0.13 - 0.05 * vf;
                var SK = SHLobby.TK_STREAK[R.pi++ % SHLobby.TK_STREAK.length];
                tp = this._tkPt(SK[0], SK[1]);
                SHFx.streak(this.tkFx, FX9.streak[R.pi % FX9.streak.length], tp.x, tp.y, 0, SK[2] * sc / SHLobby.TK_SC * vf, false, rot);
            }
        }
        this._tkT -= dt;
        if (this._tkT > 0) return;
        tp = this._tkPt(SHLobby.TK_TAIL[0], SHLobby.TK_TAIL[1]);
        if (R.state === 1 || R.state === 2) {
            this._tkT = 0.16 - 0.11 * vf;                                        // nhanh -> bụi dày, to
            if (vf > 0.08) SHFx.anim(this.tkFx, FX9.dust, x - 10 * s, R.gy + 8 * s, 0, (0.38 + 0.42 * vf) * s, 0.06, 0, true,
                                     -(18 + 34 * vf) * s, 5);
            if (R.state === 2 && vf > 0.3) this._trail(tp.x, tp.y, sc, rot);
        } else {
            this._tkT = 0.09;
            if (R.state === 3) SHFx.anim(this.tkFx, FX9.dust, x - 10 * s, R.gy + 8 * s, 0, 0.8 * s, 0.05, 0, true, -52 * s, 6);
            if (R.state === 3 || R.tc < 0.6) this._trail(tp.x, tp.y, sc, rot);
        }
    },

    /** Toạ độ stage của điểm (px, py) khung tk (gốc trên-trái, y xuống) theo chỗ / tỉ lệ / góc hiện tại của máy bay. */
    _tkPt: function (px, py) {
        var R = this.tk, n = R.node, sc = n.getScaleX(), r = n.getRotation() * Math.PI / 180;
        var lx = (px - R.rx) * sc, ly = (R.gyf - py) * sc, c = Math.cos(r), sn = Math.sin(r);
        return { x: n.getPositionX() + lx * c + ly * sn, y: n.getPositionY() - lx * sn + ly * c };   // cocos xoay thuận kim
    },

    /** Vệt gió lob_trail: đầu tròn (phải) ở đuôi máy bay, kéo dài về sau + mờ nhanh. */
    _trail: function (x, y, sc, rot) {
        if (!SHArt.has('lob_trail')) return;
        var p = SHArt.sprite('lob_trail'), k = sc / SHLobby.TK_SC;
        p.setAnchorPoint(1, 0.5);
        p.setPosition(x, y);
        p.setRotation(rot);
        p.setScale(0.55 * k, 0.8 * k);
        p.setOpacity(150);
        this.tkFx.addChild(p, 0);
        p.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.3, 0.9 * k, 0.55 * k), cc.fadeOut(0.3)), cc.removeSelf()));
    },

    /**
     * Pool sprite hiệu ứng của máy bay cất cánh: lấy 1 sprite khung `key` rảnh trong pool `name` (tạo dần tới `max` cái, gắn vào
     * `parent`; hết chỗ -> null, bỏ hạt đó). Xong việc _fxRun ẩn + trả về pool (không gỡ / tạo lại mỗi lượt).
     */
    _fxGet: function (name, key, max, parent) {
        var P = this.tkPool[name] || (this.tkPool[name] = []), c = null, i;
        for (i = 0; i < P.length; i++) if (!P[i]._on) { c = P[i]; break; }
        if (!c) {
            if (P.length >= max || !SHArt.has(key)) return null;
            c = SHArt.sprite(key);
            parent.addChild(c, 0);
            P.push(c);
        }
        c._on = true;
        c.setVisible(true);
        c.setRotation(0);
        c.setOpacity(255);
        c.setColor(cc.color(255, 255, 255));
        return c;
    },

    _fxRun: function (c, act) {
        c.runAction(cc.sequence(act, cc.callFunc(function () { c._on = false; c.setVisible(false); })));
    },

    /** Bật đi: bụi phụt sau bánh sau. */
    _tkKick: function () {
        var R = this.tk, n = R.node, s = this.bs;
        SHFx.anim(this.tkFx, SHArt.GEO.taxi9.fx.dust, n.getPositionX() - 18 * s, R.gy + 8 * s, 0, 0.72 * s, 0.05, 0, true, -64 * s, 6);
    },

    /** Rời đất: sao bung + vòng sóng dẹt trên mặt đường giữa 2 bánh, sao bắn ra, bụi toả hai bên, đèn biên dồn sáng. */
    _tkPop: function () {
        var R = this.tk, n = R.node, sc = n.getScaleX(), s = this.bs, k = sc / SHLobby.TK_SC, i;
        var x = n.getPositionX(), mx = x + (R.fx2 * 0.5) * sc, gy = R.gy, FX9 = SHArt.GEO.taxi9.fx;
        var g = this._fxGet('ring', 'fx_ring', 1, this.tkFx);
        if (g) {
            g.setPosition(mx, gy + 4 * s);
            g.setScale(0.3 * k, 0.09 * k);
            g.setOpacity(210);
            this._fxRun(g, cc.spawn(cc.scaleTo(0.5, 1.7 * k, 0.5 * k).easing(cc.easeOut(2)), cc.fadeOut(0.5)));
        }
        var b = this._fxGet('burst', 'fx_burst', 1, this.tkTop);
        if (b) {
            b.setPosition(mx, gy + 26 * s);
            b.setScale(0.32 * k);
            this._fxRun(b, cc.spawn(cc.scaleTo(0.5, 1.0 * k).easing(cc.easeOut(2)), cc.rotateBy(0.5, 35),
                                    cc.sequence(cc.delayTime(0.22), cc.fadeOut(0.28))));
        }
        for (i = 0; i < 5; i++) {
            var st = this._fxGet('pstar', 'fx_star', 5, this.tkTop), a = Math.PI * (0.1 + 0.8 * i / 4);
            if (!st) break;
            st.setPosition(mx, gy + 14 * s);
            st.setScale(0.1 * k);
            this._fxRun(st, cc.spawn(cc.moveBy(0.5, cc.p(Math.cos(a) * 190 * s, Math.sin(a) * 95 * s + 18 * s)).easing(cc.easeOut(2)),
                                     cc.scaleTo(0.5, (i % 2 ? 0.2 : 0.27) * k), cc.rotateBy(0.5, 140),
                                     cc.sequence(cc.delayTime(0.26), cc.fadeOut(0.24))));
        }
        SHFx.anim(this.tkFx, FX9.dust, x - 14 * s, gy + 8 * s, 0, 0.85 * s, 0.06, 0, true, -90 * s, 8);
        SHFx.anim(this.tkFx, FX9.dust, x + R.fx2 * sc + 14 * s, gy + 8 * s, 0, 0.75 * s, 0.06, 0, false, 80 * s, 8);
        this._lb = { t0: this._t, x: (mx - 540) / this.kx + 540 };
    },

    /** Vệt cát nhiều màu từ thùng: mây fx_cloud tô màu cát (xoay vòng bảng cầu vồng), cứ 3 hạt thêm 1 sao lấp lánh. */
    _sandPuff: function () {
        var R = this.tk, n = R.node, k = n.getScaleX() / SHLobby.TK_SC, s = this.bs, B = SHLobby.TK_BIN, D = SHLobby.TK_SAND;
        var p = this._tkPt(B[0] + (Math.random() - 0.5) * B[2], B[1] + (Math.random() - 0.5) * B[3]);
        var c = this._fxGet('sand', 'fx_cloud', 30, this.tkFx), q;
        R.pi++;
        if (c) {
            q = D[1] * k * (0.8 + Math.random() * 0.4);
            c.setColor(this.tkPal[R.pi % this.tkPal.length]);
            c.setPosition(p.x, p.y);
            c.setScale(q);
            c.setRotation((Math.random() - 0.5) * 50);
            c.setOpacity(D[3]);
            this._fxRun(c, cc.spawn(cc.scaleTo(D[2], q * 1.9), cc.moveBy(D[2], cc.p(-26 * s, -44 * s)).easing(cc.easeOut(1.6)),
                                    cc.fadeOut(D[2])));
        }
        if (R.pi % 3) return;
        var st = this._fxGet('sspark', 'fx_star', 10, this.tkFx);
        if (!st) return;
        q = 0.17 * k;
        st.setPosition(p.x + (Math.random() - 0.5) * 60 * k, p.y + (Math.random() - 0.5) * 40 * k);
        st.setScale(q * 0.4);
        this._fxRun(st, cc.spawn(cc.sequence(cc.scaleTo(0.18, q), cc.scaleTo(0.32, q * 0.3)), cc.rotateBy(0.5, 90),
                                 cc.moveBy(0.5, cc.p(-14 * s, -20 * s)), cc.sequence(cc.delayTime(0.25), cc.fadeOut(0.25))));
    },

    /** Logo nhún chào máy bay đang lướt qua sau lưng: bóp ngang -> giãn dọc -> về (easeBackOut), nghiêng nhẹ về phía máy bay. */
    _logoHi: function () {
        var L = this.logo, H = SHLobby.LOGO_HI, sx, a;
        if (!L) return;
        sx = L._sx;
        if (L.stopActionByTag) L.stopActionByTag(75);
        a = cc.sequence(cc.spawn(cc.scaleTo(0.14, sx * (1 + H[0]), sx * (1 - H[0])), cc.rotateTo(0.14, H[1])),
                        cc.spawn(cc.scaleTo(0.18, sx * (1 - H[0] * 0.5), sx * (1 + H[0])), cc.rotateTo(0.18, -H[1] * 0.4)),
                        cc.spawn(cc.scaleTo(0.34, sx, sx).easing(cc.easeBackOut()), cc.rotateTo(0.34, 0).easing(cc.easeSineOut())));
        a.setTag(75);
        L.runAction(a);
        var cs = L.getContentSize(), w = cs.width * sx, h = cs.height * sx, i;
        for (i = 0; i < 3; i++) SHFx.sparkle(this.fx, L.getPositionX() + w * (0.2 + 0.12 * i), L.getPositionY() + h * (0.05 - 0.17 * i), 0, 0.4);
    },

    update: function (dt) {
        this._t += dt;
        this._lightsTick();
        this._tkTick(dt);
        if (this.jam && this.jam.length) {
            this._bkT -= dt;
            if (this._bkT <= 0) { this._bkT = SHLobby.BONK_GAP[0] + Math.random() * SHLobby.BONK_GAP[1]; this._bonk(); }
            this._jamLife(dt);
        }
        this._sparkT -= dt;
        if (this._sparkT <= 0) {
            this._sparkT = 0.5 + Math.random() * 0.6;
            var L = this.logo, cs = L.getContentSize(), w = cs.width * L._sx, h = cs.height * L._sx;   // logo 2_1 (689 x 695) / D (890 x 674)
            SHFx.sparkle(this.fx, L.getPositionX() + (Math.random() - 0.5) * w * 0.8, L.getPositionY() + (Math.random() - 0.5) * h * 0.7, 0, 0.35);
        }
        var c = SHSave.get().coins;
        if (c !== this._coins) {
            this._coins = c;
            this.coinLabel.setText(SHText.num(c));
            SHFx.pulse(this.coinLabel, 1, 1.15);
        }
    },

    _touch: function (phase, loc) {
        var U = this.ui;
        if (SHUi.route(U, phase, loc.x / U.K - U.SX, loc.y / U.K)) return true;
        var x = loc.x / this.K - this.SX, y = loc.y / this.K;
        if (phase === 'began') {
            this._down = SHUi.hitList(this.btns, x, y);
            if (this._down) {
                var n = this._down.node;
                n.stopAllActions();
                n.runAction(cc.scaleTo(0.06, (n._sx || 1) * 0.92, (n._sy || 1) * 0.92));
            }
            return true;
        }
        if (phase === 'ended' && this._down) {
            var d = this._down;
            this._down = null;
            SHFx.squash(d.node, d.node._sx || 1, d.node._sy || 1);
            if (SHUi.hitList(this.btns, x, y) === d) { SHSound.play('button'); d.cb(); }
        }
        return true;
    },

    _openCheat: function () {
        var self = this, S = SHSave.get();
        SHPopups.cheat(this.ui, {
            level: S.level, inGame: false,
            onGo: function (lv) { S.level = lv; SHSave.flush(); self._fitPlay(lv); },
            onCoins: function () { SHSave.addCoins(SHCheat.COINS); SHSound.play('coin'); },
            onBoost: function () {
                for (var i = 0; i < SHSave.KINDS.length; i++) {
                    var k = SHSave.KINDS[i];
                    S.unlocked[k] = true; S.seen['boost_' + k] = true; S.boost[k] += SHCheat.BOOST;
                }
                SHSave.flush();
            }
        });
    },

    /** Sảnh không có banner (chỉ màn chơi có, anh 14/11): bàn -> sảnh thì sảnh vào trước, tắt banner ở đây. */
    onEnter: function () {
        this._super();
        SHAds.hideBanner();
    },

    onBack: function () {
        if (SHUi.back(this.ui)) return;
        this.scene.exitGame();
    }
});

// ---------------------------------------------------------------- bố cục (khung sảnh 1920, y xuống)
SHLobby.REF = 1920;            // khung vẽ nền bg_home2 (hàng 0 = đỉnh màn)
SHLobby.SKY_SHARE = 0.5;       // máy cao hơn 1920: nửa phần dư kéo trời (khối xuống theo), nửa kia nằm quanh cụm nút
SHLobby.S_MIN = 0.8;           // máy thấp: khối co tối thiểu
// khe số màn trên nút LEVEL ▶ (toạ độ thiết kế x; đo script trên btn_play 734 px: chữ LEVEL kể viền hết x 420, ▶ kể viền từ
// x 572; khung đặt từ 173,9 với tỉ lệ 0,9804) — chừa ~17 px bên trái (thở như "LEVEL 9"), ~12 px trước ▶
SHLobby.PLAY_GAP = [603, 723];
// vùng chữ "LEVEL n" trên btn_play_blank (đo script của agent art: thân xanh dải y 50-150 chạy x 40..567, mép ▶ kể viền x 567;
// chừa đầu bo trái + khe trước ▶) -> toạ độ thiết kế x (khung từ 173,9, tỉ lệ 0,9804)
SHLobby.PLAY_TEXT = [236, 704];
SHLobby.GAP_MIN = 24;          // máy thấp: khe tối thiểu sân kẹt -> nút LEVEL ...
SHLobby.BOT_MIN = 26;          // ... và nút LEVELS -> đáy màn
SHLobby.BTN_SPLIT = 0.5;       // cụm nút nằm giữa khoảng trống dưới sân kẹt
SHLobby.LOGO = [540, 452, 0.9];  // logo: tâm x, y + tỉ lệ khung logo (mép dưới ~755 < đỉnh thân máy bay cất cánh ~825)
SHLobby.BOB_PX = 7;            // logo nhún (px)
// đèn biên: sóng sáng rộng GLOW_W px chạy GLOW_V px/s, đèn nghỉ mờ GLOW_IDLE
SHLobby.GLOW_S = 0.42; SHLobby.GLOW_IDLE = 60; SHLobby.GLOW_W = 170; SHLobby.GLOW_V = 760;
// máy bay cất cánh (làm lại 16/11 "cảm xúc hơn, wow hơn"): tỉ lệ khung tk, điểm đất y, chặng x (khung 1920, nhân kx)
// [dừng đầu đường băng, hết đà, thêm lúc nghếch], tỉ lệ cuối, nghỉ [tối thiểu, thêm ngẫu nhiên] (s), độ cao bóng tắt hẳn
// Vòng 6,3-7,1 s: lăn vào 1,25 -> phanh 0,26 -> lùi lấy đà 0,2 -> chạy đà 1,4 -> nghếch 0,3 -> bay 2,0 -> nghỉ 0,9-1,7.
SHLobby.TK_SC = 0.94;
SHLobby.TK_GY = 1110;          // vạch giữa đường băng 1028, mép dưới 1144 (GEO.lobby.bg.rw_lines) -> bánh ở nửa gần
SHLobby.TK_X = [40, 320, 140];
// đà: [thời gian lăn vào (s), lùi lấy đà (px), thời gian nhún lùi (s), chúi mũi khi phanh (độ), thân bóp ngang, dọc]
SHLobby.TK_WIND = [1.25, 12, 0.2, 2.5, 1.03, 0.9];
SHLobby.TK_RUN_T = 1.4;        // chạy đà (easeIn 2,2): hết đà ~460 px/s = tốc độ đầu đường bay
SHLobby.TK_VMAX = 460;         // tốc độ coi là "hết đà" (px khung / s, nhân kx): bụi / nhún / vệt tốc độ theo tỉ lệ này
// nghếch mũi [lúc rời đất, trần lúc leo, hệ số theo góc đường bay] (độ)
SHLobby.TK_PITCH = [12, 28, 0.55];
// đường bay bezier từ chỗ rời đất (gốc = điểm đất bánh sau): [đk1 x, y, đk2 x, y, cuối x, y] (khung 1920, y LÊN; ngang x kx,
// dọc x bs). ĐO bằng sg-art6-tmp/tkpath.py trên mặt nạ alpha logo + khung tk: lướt sau góc dưới phải logo (che nhiều nhất
// ~40 % thân ở giây 1,05) rồi ra khỏi màn bên phải đúng lúc hết 2 s.
SHLobby.TK_PATH = [300, 60, 360, 470, 780, 960];
SHLobby.TK_END_S = 0.5;
SHLobby.TK_CLIMB_T = 2.0;      // bay từ lúc nhấc bánh tới khi ra khỏi màn (s)
SHLobby.TK_REST = [0.9, 0.8];
SHLobby.TK_BOUNCE = [2.6, 2.5, 3.5];   // thân nhún giảm xóc: biên độ (px khung) x tốc độ, nhịp (Hz) = [1] + [2] x tốc độ
SHLobby.TK_WAG = [0.78, 6, 0.62, 2];   // vẫy cánh chào: bắt đầu (s sau rời đất), biên độ (độ), thời gian (s), số lần
SHLobby.TK_HI = 0.86;                  // logo nhún chào (s sau rời đất) - đúng lúc máy bay lướt sau góc logo
SHLobby.LOGO_HI = [0.035, 2.2];        // logo chào: bóp / giãn, nghiêng (độ)
SHLobby.TK_BIN = [214, 46, 70, 18];    // miệng thùng cát (px khung tk) + độ toả ngang / dọc
SHLobby.TK_SAND = [0.04, 0.27, 0.9, 235, 0.12];   // vệt cát: nhịp (s), tỉ lệ fx_cloud, sống (s), độ đậm, pha trắng
SHLobby.TK_STREAK = [[70, 96, 0.8], [60, 248, 0.7]];   // vệt tốc độ: điểm (px khung tk) + tỉ lệ fx9_streak
SHLobby.GLOW_BURST = [1500, 150, 0.75, 0.55];    // đèn biên dồn sáng lúc rời đất: px/s, rộng px, s, phóng thêm
SHLobby.TK_LIFT_H = 260;
SHLobby.TK_SH_S = 0.8;         // bóng lob_shadow (611 px) x TK_SH_S x tỉ lệ máy bay (dọc thêm x 0,6)
SHLobby.TK_TAIL = [40, 170];   // điểm đuôi (px khung tk 501 x 326) - gốc vệt gió
SHLobby.TK_VOL = 0.35;
SHLobby.TK_WHEEL_R = 21;       // bán kính bánh (px khung tk), tâm bánh = đáy hốc + TK_WHEEL_DY
SHLobby.TK_WHEEL_DY = 6;
SHLobby.WHEEL9_D = 62;         // đường kính bánh trong khung wheel9 (64 px)
SHLobby.TK_COLORS = ['blue', 'red', 'yellow', 'green', 'purple', 'orange', 'pink', 'teal'];
// sân kẹt
SHLobby.JAM_SC = 0.84;         // tỉ lệ khung taxi9 mặc định khi dòng bảng thiếu cột tỉ lệ
SHLobby.NUDGE = 8;             // nhích lên đụng (px, <= 10: các cặp trong bảng đã chạm sẵn)
SHLobby.NUDGE_T = 0.17;
SHLobby.BACK_T = 0.3;
SHLobby.BONK_GAP = [2, 2];     // 2-4 s một cú
SHLobby.BONK_VOL = 0.4;
SHLobby.JAM_BREATH = [0.018, 1.5, 0.8];   // thở: giãn dọc, chu kỳ (s) = [1] + ngẫu nhiên [2]
SHLobby.FIDGET = [3.5, 5];                // rung sốt ruột: lắc (độ), nảy (px)
SHLobby.FIDGET_GAP = [3, 3];              // 3-6 s một lần
/**
 * Bảng máy bay sân kẹt — B2a (mockup sanh_B2a), ĐO bằng tools/sandhaul/art/lobby1611/jamfit.py (anh 16/11 lượt 2: "giống
 * mockup, đo bằng script"): [x, y điểm đất (khung 1920 = hàng nền bg_home2), hướng, lật, màu, đụng (chỉ số chiếc ngay trước
 * mũi, -1 = không), tỉ lệ khung taxi9 RIÊNG (nhân thêm bù cỡ nhìn thấy SHBoard.t9k theo hướng), nghiêng (độ, chiều kim
 * đồng hồ, quanh tâm khối)]. Diện tích nhìn thấy khớp mockup trong +-1 %, tâm lệch <= 4 px; z theo y (chiếc thấp đè chiếc
 * cao); cặp đâm đầu dưới phải (đỏ -> vàng lật) = chỗ sao bonk của mockup. Tờ đối chiếu: sg-art6-tmp/xem/sanh_B2a_doi_chieu.jpg.
 */
SHLobby.JAM = [
    [121.7, 1322.0, 'ur', 0, 'red', 3, 0.999, 0],
    [750.0, 1463.6, 'r', 0, 'red', 4, 0.944, -6],
    [979.7, 1309.8, 'u', 0, 'orange', -1, 0.831, -6],
    [325.4, 1322.8, 'r', 0, 'yellow', 7, 0.951, 6],
    [949.0, 1463.4, 'r', 1, 'yellow', 1, 0.954, 2],
    [642.4, 1322.0, 'ur', 0, 'green', 8, 0.922, 0],
    [323.4, 1459.7, 'ur', 1, 'teal', -1, 0.919, -4],
    [485.1, 1291.9, 'd', 0, 'blue', -1, 0.756, -4],
    [822.1, 1329.8, 'r', 0, 'purple', 2, 0.892, 4],
    [116.7, 1463.2, 'r', 1, 'pink', -1, 0.961, -2],
    [533.0, 1463.0, 'r', 0, 'white', 1, 1.012, 2]
];
/** Bảng B2b (mockup sanh_B2b, đo cùng cách, dựng trên sân B2a: mockup -> nền dịch theo hàng đèn biên dưới đường băng): dòng
 * máy bay đâm đầu nhau giữa sân (lam -> lá lật = chỗ sao bonk), hồng chen chéo, ngọc dừng ở lối lên đường băng, trắng ra nhánh trái. */
SHLobby.JAM_B = [
    [102.8, 1357.5, 'r', 0, 'red', 2, 0.897, -2],
    [886.4, 1353.4, 'r', 1, 'orange', 6, 0.824, -6],
    [257.6, 1354.9, 'r', 0, 'yellow', 5, 0.887, -2],
    [609.9, 1355.8, 'r', 1, 'green', 5, 0.893, 4],
    [1006.3, 1286.3, 'u', 0, 'teal', -1, 0.717, -6],
    [407.4, 1356.1, 'r', 0, 'blue', 3, 0.868, -6],
    [745.8, 1353.7, 'r', 1, 'purple', 3, 0.896, 0],
    [455.2, 1425.2, 'ur', 0, 'pink', 5, 0.903, 4],
    [103.7, 1464.2, 'd', 0, 'white', -1, 0.613, 6]
];
SHLobby.JAM_SET = SHLobby.JAM;  // đổi thành SHLobby.JAM_B để dùng bố cục ngã ba
