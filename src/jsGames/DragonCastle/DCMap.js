// FILE: src/jsGames/DragonCastle/DCMap.js
/**
 * DCMap — ban do vuong quoc giua cac Round (ban goc: round-map sau moi man x-8, va luc bat dau). Anh map_wide.webp: giua = ui/mapS_3
 * (duong vang chu S lien 1 -> 8) cat 16:9, hai ben noi rong (MAP_PAD); 8 huy hieu do tay tren anh goc 1536 x 1024 (MARKS, nhu
 * scratch-mh/dyna2d/tools/compose_worldmap.py). Dau hiep si di tu chang cu sang chang moi, ruy bang ten chang dat sat
 * huy hieu (khong che cong trinh). Cham hoac 4 s thi di tiep. Dau hiep si di DOC DUONG HAT VANG (ROADS), khong cat thang
 * (anh che 30/10 "dau nhan vat khong di theo dung duong noi").
 */
var DCMap = cc.Node.extend({
    ctor: function (fromRound, toRound, done) {
        this._super();
        this._done = done;
        var ws = cc.director.getWinSize(), W = ws.width, H = ws.height;
        this.W = W; this.H = H;
        var bg = DCArt.image(DCMap.IMG);
        // CA CHIEU CAO anh luon nam tron trong man: 8 huy hieu tu day toi dinh deu thay (anh che 30/10: man 20:9 phu kin
        // theo be ngang thi cat mat day, chang 1-3 roi ra ngoai; cover o 1084 x 500 phai cat 162 / 900 px, mat huy hieu 3
        // hoac lau dai / rong tren dinh). Anh map_wide.webp 2048 x 900 = ban do 1600 x 900 cu GIU NGUYEN o giua + hai dai
        // MAP_PAD px Codex ve noi (bien / may / tuong thanh / nui lua) -> man toi ~2,27:1 (iPhone ngang 2,17, Android 20:9
        // 2,22) phu kin bang anh that. Anh che 09/12 "2 ben co nen xam trong, co ve bi cat lap" (ban lat guong nhuom xam).
        var bs = bg.getContentSize(), s = H / bs.height, iw = bs.width * s;
        bg.setScale(s);
        bg.setPosition(W / 2, H / 2);
        this.addChild(bg, 0);
        // man con rong hon ca anh rong (> 2,27:1): lap them ban lat guong, KHONG nhuom (mau lien tung pixel o mep)
        if (iw < W - 1) {
            for (var side = -1; side <= 1; side += 2) {
                var mir = DCArt.image(DCMap.IMG);
                mir.setScale(s);
                mir.setFlippedX(true);
                mir.setPosition(W / 2 + side * iw, H / 2);
                this.addChild(mir, 0);
            }
        }
        this._s = s;
        // goc toa do MARKS / ROADS = mep trai phan ban do 1600 px o giua (bo hai dai noi MAP_PAD)
        this._ox = (W - (bs.width - 2 * DCMap.MAP_PAD) * s) / 2;
        this._oy = (H - bs.height * s) / 2;
        this._bh = bs.height;
        this.from = fromRound; this.to = toRound;
        for (var i = 1; i <= 8; i++) {
            var p = this.mark(i);
            var col = i <= toRound ? [255, 244, 210] : [150, 150, 160];
            var n = DCArt.label(String(i), 22, { color: col });
            n.setPosition(p.x, p.y);
            this.addChild(n, 3);
            if (i < toRound) {
                var st = DCArt.sprite('ui_ico_star');
                st.setScale(17 / 72);
                st.setPosition(p.x + 16, p.y + 12);
                this.addChild(st, 4);
            }
        }
        var tp = this.mark(toRound);
        this.ring = new cc.DrawNode();
        this.ring.drawDot(cc.p(0, 0), 24, cc.color(255, 236, 120, 60));
        this.ring.setScaleY(0.62);
        this.ring.setPosition(tp.x, tp.y);
        this.addChild(this.ring, 2);
        this.knight = DCArt.sprite('ui_ico_lives');
        // dau hiep si to hon (anh 29/10: 34 -> 54); ruy bang ten chang phia tren day len theo cho khoi de dau
        this.knight.setScale(DCMap.KNIGHT / 72);
        this.knight.setAnchorPoint(0.5, 0);
        this._route(fromRound, toRound);
        var fp = this.mark(fromRound);
        this.knight.setPosition(fp.x, fp.y + 12);
        this.addChild(this.knight, 6);
        // the chang (nhu the STAGE trong man): ruy bang GIU TI LE (truoc keo dan ngang theo chu nen det, dai) mang 'ROUND N',
        // ten chang chu vien ngay duoi; ca the dat ngay tren dau hiep si o huy hieu dich (chang tren cung thi dat duoi huy
        // hieu), chi xe ngang khi sat mep man. Anh che 30/10 "ruy bang ten stage o map khong hop li": truoc dat sat mep trai.
        var card = new cc.Node();
        card.setCascadeOpacityEnabled(true);
        var rib = DCArt.sprite('ui_panel_ribbon');
        var rs = rib.getContentSize(), rk = DCMap.RIB_W / rs.width, rh = rs.height * rk;
        rib.setScale(rk);
        card.addChild(rib, 0);
        var lb = DCArt.label('ROUND ' + toRound, 26, { color: [255, 240, 200], stroke: [90, 10, 20] });
        lb.setPosition(0, rh * 0.17);
        DCUi.fit(lb, DCMap.RIB_W * 0.62);
        card.addChild(lb, 1);
        var nm = DCArt.label(DCPlay.ROUND_NAMES[toRound - 1] || '', 18, { color: [255, 236, 170], stroke: [40, 20, 10] });
        nm.setPosition(0, -rh / 2 - 12);
        card.addChild(nm, 1);
        var above = tp.y + 12 + DCMap.KNIGHT + 6 + 24 + rh / 2;
        var cy = above + rh / 2 <= H - 6 ? above : tp.y - 24 - rh / 2;
        var half = Math.max(DCMap.RIB_W, nm.textWidth()) / 2 + 6;
        // iOS ngang: the chang xe ngang khong lot vao le tai tho + goc bo (DCUi.safeX; Android 0 = y nhu cu)
        var SX = DCUi.safeX();
        card.setPosition(Math.min(Math.max(tp.x, half + SX), W - half - SX), cy);
        card.setOpacity(0);
        this.addChild(card, 7);
        this._card = card;
        var hint = DCArt.label('TAP TO CONTINUE', 15, { color: [255, 255, 255] });
        hint.setPosition(W / 2, 16);
        this.addChild(hint, 8);
        this._hint = hint;
        this._t = 0;
        var self = this;
        this._tl = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE, swallowTouches: true,
            onTouchBegan: function (t) { DCTouchPin.hold(t); return true; },
            onTouchEnded: function () { if (self._t > 1.0) self.finish(); }
        });
        cc.eventManager.addListener(this._tl, this);
        this.scheduleUpdate();
        DCSound.music('round-map');
    },

    mark: function (i) {
        var M = DCMap.MARKS[i - 1], k = 1600 / 1536, cropY = 83;
        return this._px(M[0] * k, M[1] * k - cropY);
    },

    /** Diem tren phan ban do 1600 x 900 giua anh (px, y xuong) -> toa do man. */
    _px: function (px, py) {
        return { x: this._ox + px * this._s, y: this._oy + (this._bh - py) * this._s };
    },

    /** Duong di tu huy hieu a toi b qua cac moc ROADS (di lui thi dao chieu); _len = do dai cong don tung diem. */
    _route: function (a, b) {
        var lo = Math.min(a, b), hi = Math.max(a, b), pts = [this.mark(lo)], r, j;
        for (r = lo; r < hi; r++) {
            var M = DCMap.ROADS[r - 1] || [];
            for (j = 0; j < M.length; j++) pts.push(this._px(M[j][0], M[j][1]));
            pts.push(this.mark(r + 1));
        }
        if (a > b) pts.reverse();
        var len = [0];
        for (j = 1; j < pts.length; j++) len.push(len[j - 1] + Math.sqrt(Math.pow(pts[j].x - pts[j - 1].x, 2) + Math.pow(pts[j].y - pts[j - 1].y, 2)));
        this._pts = pts;
        this._len = len;
        // dung yen (lan dau vao game) van giu nhip cu: ruy bang hien sau WALK_MIN s
        this._walk = Math.min(DCMap.WALK_MAX, Math.max(DCMap.WALK_MIN, len[len.length - 1] / DCMap.WALK_SPEED));
    },

    /** Diem o quang duong d (px man) doc theo _pts. */
    _at: function (d) {
        var P = this._pts, L = this._len, j = 1;
        if (P.length < 2 || d <= 0) return P[0];
        while (j < P.length - 1 && L[j] < d) j++;
        var seg = L[j] - L[j - 1], f = seg > 0 ? Math.min(1, (d - L[j - 1]) / seg) : 1;
        return { x: P[j - 1].x + (P[j].x - P[j - 1].x) * f, y: P[j - 1].y + (P[j].y - P[j - 1].y) * f };
    },

    update: function (dt) {
        this._t += dt;
        var wk = this._walk, p = Math.min(1, Math.max(0, (this._t - 0.4) / wk));
        var e = p * p * (3 - 2 * p), q = this._at(e * this._len[this._len.length - 1]);
        this.knight.setPosition(q.x, q.y + 12 + Math.abs(Math.sin(this._t * 9)) * (p > 0 && p < 1 ? 5 : 0));
        if (p >= 1) {
            var o = Math.min(255, Math.round((this._t - 0.4 - wk) * 600));
            if (o > 0) this._card.setOpacity(o);
        }
        this.ring.setScale(1 + Math.sin(this._t * 5) * 0.12);
        this.ring.setScaleY(0.62 * (1 + Math.sin(this._t * 5) * 0.12));
        this._hint.setOpacity(this._t > 1 ? 160 + Math.round(Math.sin(this._t * 4) * 90) : 0);
        if (this._t > 2.6 + wk) this.finish();
    },

    finish: function () {
        if (this._finished) return;
        this._finished = true;
        this.unscheduleUpdate();
        if (this._done) this._done();
    },

    onBack: function () { if (this._t > 0.5) this.finish(); },

    onExit: function () {
        if (this._tl) cc.eventManager.removeListener(this._tl);
        this._tl = null;
        DCArt.release(DCMap.IMG);
        this._super();
    }
});

// cao dau hiep si tren ban do (don vi thiet ke, sprite ui_ico_lives 72 px)
DCMap.KNIGHT = 54;
/** Be ngang ruy bang ten chang (giu ti le anh). */
DCMap.RIB_W = 230;
/** Anh ban do rong 2048 x 900 (tools/dc/art.py) va be ngang moi dai noi hai ben (px anh); toa do MARKS / ROADS tinh tren
 * phan 1600 px o giua. */
DCMap.IMG = 'map_wide.webp';
DCMap.MAP_PAD = 224;
DCMap.MARKS = [[225, 876], [674, 844], [1170, 884], [1107, 555], [432, 570], [426, 240], [818, 255], [1326, 230]];
/**
 * Moc giua huy hieu i va i + 1 (ROADS[i - 1]), toa do phan ban do 1600 x 900 giua map_wide.webp (y xuong): do tu chuoi hat vang tren anh
 * (loc mau hat -> Dijkstra bam hat, cho hat bi che (cau tau 2-3, sau guong nuoc 3-4, cua hang 5) thi cat thang -> rut
 * gon sai so 3 px). Doi phan giua anh ban do thi phai do lai.
 */
DCMap.ROADS = [
    [[366, 836], [378, 828], [434, 818], [442, 810], [520, 804], [526, 800], [666, 800]],
    [[750, 798], [778, 808], [862, 822], [936, 822], [954, 812], [988, 808], [992, 804], [1086, 804], [1112, 810], [1126, 824], [1138, 824], [1146, 832], [1158, 832], [1166, 838]],
    [[1244, 838], [1250, 844], [1292, 844], [1302, 840], [1304, 742], [1358, 684], [1360, 620], [1352, 612], [1352, 602], [1344, 588], [1302, 548], [1288, 546], [1260, 526], [1240, 526], [1222, 510], [1190, 504], [1176, 496]],
    [[1108, 496], [1080, 504], [1020, 504], [988, 496], [980, 488], [970, 488], [960, 478], [950, 478], [934, 468], [880, 460], [874, 454], [776, 450], [714, 512], [486, 514], [482, 510]],
    [[450, 432], [418, 400], [418, 362], [426, 354], [426, 328], [368, 264], [366, 248], [368, 208], [396, 184], [406, 184], [412, 178], [434, 178]],
    [[466, 168], [474, 176], [526, 182], [608, 236], [668, 250], [726, 244], [748, 228], [758, 226], [786, 200], [798, 200], [820, 188], [846, 188]],
    [[914, 186], [944, 202], [956, 214], [966, 214], [980, 222], [990, 232], [1046, 238], [1148, 238], [1210, 248], [1268, 248], [1280, 246], [1336, 184], [1350, 176], [1362, 176]]
];
/** Thoi gian di: do dai duong / WALK_SPEED (px man / s), kep trong [WALK_MIN, WALK_MAX] s. */
DCMap.WALK_SPEED = 330;
DCMap.WALK_MIN = 1.6;
DCMap.WALK_MAX = 2.4;
