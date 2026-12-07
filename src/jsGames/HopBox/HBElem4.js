// FILE: src/jsGames/HopBox/HBElem4.js
/**
 * Phần tử bàn đợt 4 của Chick Carton (màn 151-450, lộ trình iOS; luật ở HBCore - KHÔNG sửa lõi): lớp HIỂN THỊ + hoạt cảnh theo
 * sự kiện lõi. Nạp SAU HBElem, móc vào HBBoard bằng cách BỌC các móc đợt 3 (_elemBoard / _elemTray / _elemEvent) + _onEat /
 * _syncCoop - không sửa HBBoard / HBElem.
 *
 *   Crates 200    thùng = khối behavior 2 (lõi, chỉ số P0..P-1, không có khay): nắp gỗ 3 nấc (crate_1 / 2 / 3 theo cú còn lại,
 *                 lớp phủ autotile như thân khay) + nẹp chéo + đĩa đếm cú; phủ khay / gà bên dưới (gà bị phủ ẩn tới khi vỡ).
 *                 Gà cầm búa (hammer_held) được nuốt -> búa bay tới thùng gần nhất (sự kiện crate), đập (fx_hammer_hit), nắp
 *                 nứt thêm; vỡ (crateOpen) -> dăm gỗ bắn, nắp tan, gà / khay bên dưới nảy ra
 *   Gate 250      cổng một chiều trên ô khay (piece.gates {ô: cờ Top 1 / Right 2 / Bottom 4 / Left 8}): thanh gỗ đinh vàng
 *                 (gate_rail_h / _v) dọc mép ô + biển cấm vào (gate_no_entry, mũi tên chỉ VÀO khay qua mép đó)
 *   Rope 300      dây chắn ô (lv.ropes): 2 cọc (rope_post) + dây trắng lặp (rope_tile_h / _v) tô màu dây + đĩa đếm nấc; gà cầm kéo
 *                 màu dây (scissors_<màu>) được nuốt -> kéo bay tới dây, cắt (fx_rope_snap), hết nấc -> dây đứt 2 nửa rơi
 *   Floor 350     sàn màu (lv.floors): tấm floor_<màu> phủ ô bàn, dưới khay (chỉ khay cùng màu đi qua - lõi)
 *   Secret 400    khay bí ẩn (piece.mystery): khăn chần (secret_cover, lớp phủ khay) + dấu ? + đĩa đếm số khay còn phải xong;
 *                 về 0 -> khăn bay lên tan, khay lộ màu
 *   Barricade 450 rào (lv.bars): cột đèn xanh ở ô điều khiển (luôn chặn) + thanh sọc lặp dài theo số ô còn lại + đầu bo; MỖI
 *                 gà được nuốt -> mọi rào ngắn 1 ô (bụi tung ở ô vừa thoáng)
 */
var HBElem4 = (function () {
    // BarricadeRule.GetStep RVA 0x022B4EB8 (= HBCore BAR_STEP): Up (0,+1), Right (1,0), Down (0,-1), Left (-1,0) - y XUỐNG
    var BAR_STEP = [[0, 1], [1, 0], [0, -1], [-1, 0]];
    /** Nắp thùng theo cú còn lại: >= 3 nguyên (crate_1), 2 nứt (crate_2), 1 vỡ nặng (crate_3) - kit MANIFEST. */
    function crateStage(left) { return left >= 3 ? 'crate_1' : (left === 2 ? 'crate_2' : 'crate_3'); }
    /** Cờ cổng -> mép ô: [dx, dy] pháp tuyến ra ngoài (y XUỐNG) + góc biển (mũi tên kit chỉ PHẢI; xoay cho chỉ vào khay). */
    var GATE_SIDES = [[1, 0, -1, 90], [2, 1, 0, 180], [4, 0, 1, -90], [8, -1, 0, 0]];
    return { BAR_STEP: BAR_STEP, crateStage: crateStage, GATE_SIDES: GATE_SIDES };
})();

/** Node chứa: mờ / hiện lan xuống con (fadeOut cả cụm). */
HBElem4.cascade = function (n) { if (n && n.setCascadeOpacityEnabled) n.setCascadeOpacityEnabled(true); return n; };

// ================================================================================== móc vào HBBoard (bọc móc đợt 3)
(function () {
    var PB = HBBoard.prototype, b0 = PB._elemBoard, t0 = PB._elemTray, e0 = PB._elemEvent, eat0 = PB._onEat, co0 = PB._syncCoop;
    PB._elemBoard = function () { if (b0) b0.call(this); this._e4Board(); };
    PB._elemTray = function (i) { if (t0) t0.call(this, i); this._e4Tray(i); };
    PB._elemEvent = function (e) { if (!this._e4Event(e) && e0) e0.call(this, e); };
    PB._onEat = function (e) {
        // ô bé vừa nuốt (kéo bay từ đây tới dây ở sự kiện rope kế tiếp - sự kiện rope không mang toạ độ)
        if (e && e.sc >= 0) this._e4Sc = { x: e.x, y: e.y };
        return eat0.call(this, e);
    };
    PB._syncCoop = function (d) {
        var r = co0.call(this, d);
        if (this._e4Peek) this._e4Peek(d);
        return r;
    };
})();

/** Đặt sprite (g, n) có HỘP ALPHA rộng w, tâm alpha ở (x, y) trong cha. */
HBBoard.prototype._e4Art = function (par, n, w, x, y, z) {
    var it = HBArt.info('element', n), bb = it && it.bbox, s = HBArt.spriteW('element', n, w * (bb ? it.w / (bb[2] - bb[0]) : 1));
    HBArt.atBBox(s, x, y, 'element', n);
    s._e4n = n;
    par.addChild(s, z === undefined ? 4 : z);
    return s;
};
/** Như _e4Art nhưng theo CHIỀU CAO hộp alpha h. */
HBBoard.prototype._e4ArtH = function (par, n, h, x, y, z) {
    var it = HBArt.info('element', n), bb = it && it.bbox, w = bb ? h * (bb[2] - bb[0]) / (bb[3] - bb[1]) : h;
    return this._e4Art(par, n, w, x, y, z);
};
/** Đĩa đếm xanh (counter_badge_green) đường kính dia + số trắng viền xanh đậm, chữ giữa MẶT đĩa; mk = tên đo lệch. */
HBBoard.prototype._e4Count = function (par, x, y, dia, n, z, mk) {
    var bd = this._e4Art(par, 'counter_badge_green', dia, x, y, z);
    bd._mk = mk;
    var lb = HBArt.label(String(n), HBArt.capSize(dia * 0.44), { edge: [10, 60, 20], mk: mk + '/t' });
    HBArt.onFace(lb, 'element', 'counter_badge_green', bd);
    par.addChild(lb, z + 1);
    return { badge: bd, label: lb };
};
/**
 * Dải lặp (rope_tile / barricade_tile _h | _v) dài L, dày thick, tâm (x, y) trong cha: mảnh nối liền, mảnh cuối cắt bớt
 * (setTextureRect) - không giãn hoa văn. rgb tô màu (dây trắng). Trả node chứa (các mảnh là con).
 */
HBBoard.prototype._e4Strip = function (par, n, horiz, L, thick, x, y, z, rgb) {
    var it = HBArt.info('element', n), p = it ? HBArt.path('element', n) : null, nd = HBElem4.cascade(new cc.Node());
    nd.setPosition(x, y);
    par.addChild(nd, z);
    if (!it || !p || L <= 0) return nd;
    var ks = thick / (horiz ? it.h : it.w), tw = (horiz ? it.w : it.h) * ks, a = -L / 2;
    while (a < L / 2 - 0.5) {
        var seg = Math.min(tw, L / 2 - a), part = seg / ks;
        var s = new cc.Sprite(p, horiz ? HBArt.rectOf('element', n, 0, 0, part, it.h) : HBArt.rectOf('element', n, 0, 0, it.w, part));
        s.setScale(ks);
        s.setAnchorPoint(horiz ? 0 : 0.5, horiz ? 0.5 : 1);
        s.setPosition(horiz ? a : 0, horiz ? 0 : -a);
        if (rgb) s.setColor(cc.color(rgb[0], rgb[1], rgb[2]));
        nd.addChild(s, 0);
        a += seg;
    }
    return nd;
};
/** Tâm ô (x, y) trong this.layer. */
HBBoard.prototype._e4Cell = function (x, y) { return cc.p((x + 0.5) * this.C, -(y + 0.5) * this.C); };

// ================================================================================== dựng (sau khi có khay / gà / chuồng)
HBBoard.prototype._e4Board = function () {
    var B = this.B, i;
    this.crates4 = [];
    this.ropes4 = [];
    this.bars4 = [];
    this._e4Floors();
    for (i = B.P0; i < B.P; i++) this._e4Crate(i);
    for (i = 0; i < (B.R | 0); i++) this._e4Rope(i);
    for (i = 0; i < (B.BR | 0); i++) this._e4Bar(i);
    for (i = 0; i < B.C; i++) {
        var n = this.cats[i];
        if (!n || !n._sp) continue;
        if (B.chand[i]) this._e4Tool(n, 'hammer_held', B.ckey[i] >= 0);
        if (B.csc[i] >= 0) this._e4Tool(n, 'scissors_' + HBArt.kc(B.csc[i]), B.ckey[i] >= 0 || !!B.chand[i]);
        if (B.catCover[i] >= 0) n.setVisible(false);         // gà dưới thùng: ẩn tới khi thùng vỡ
    }
    for (i = 0; i < B.D; i++) if (this.coops[i] && !this.coops[i].tower) this._e4Peek(i);
};
/** Gà mang búa / kéo: đồ nghề cầm bên phải thân (đã có chìa thì bên trái, lật ngang), lắc nhẹ. */
HBBoard.prototype._e4Tool = function (n, nm, left) {
    if (!HBArt.has('element', nm)) return;
    var o = HBArt.bboxOff(n._sp), sg = left ? -1 : 1, hammer = nm === 'hammer_held';
    var s = this._e4Art(n._body, nm, o.w * (hammer ? 0.34 : 0.38), o.x + sg * o.w * 0.42, o.y - o.h * (hammer ? 0.06 : 0.2), 4);
    if (left) { s.setScaleX(-s.getScaleX()); }
    var r0 = sg * (hammer ? -14 : 12);
    s.setRotation(r0);
    s.runAction(cc.repeatForever(cc.sequence(cc.rotateTo(0.8, r0 + sg * 10).easing(cc.easeSineInOut()), cc.rotateTo(0.8, r0).easing(cc.easeSineInOut()))));
    n[hammer ? '_hammer' : '_scis'] = s;
};
/**
 * Gà kế tiếp ló cửa chuồng mang búa / kéo: đồ nghề là CON của sprite gà ló (nhô lên cùng peekUp, gỡ cùng gà khi đổi lượt),
 * cạnh phải phần thân ló, rộng 0,2 bề ngang chuồng.
 */
HBBoard.prototype._e4Peek = function (d) {
    var c = this.coops[d], B = this.B;
    if (!c || c.tower || !c.peek) return;
    var k = B.dHead(d);
    if (k < 0) return;
    var e = B.dq[d][k], nm = e.hand ? 'hammer_held' : (e.sc >= 0 ? 'scissors_' + HBArt.kc(e.sc) : null);
    if (!nm || !HBArt.has('element', nm)) return;
    var sk = Math.abs(c.peek._sx || c.peek.getScaleX()) || 1, cs = c.peek.getContentSize();   // _sx: cỡ ĐÍCH (con sau tiến lên đang co)
    var s = this._e4Art(c.peek, nm, c.cw * 0.2 / sk, cs.width * 0.8, cs.height * 0.42, 5);
    s.setRotation(e.hand ? -14 : 12);
    c.peek._tool4 = s;
};

// ---- Floor: tấm sàn màu mỗi ô (dưới khay, trên nền bàn)
HBBoard.prototype._e4Floors = function () {
    var B = this.B, C = this.C, k, any = false;
    for (k = 0; k < B.n; k++) if (B.floorColor[k] >= 0) { any = true; break; }
    if (!any) return;
    var fl = new cc.Node();
    this.layer.addChild(fl, 1);
    this.floor4 = fl;
    for (k = 0; k < B.n; k++) {
        var col = B.floorColor[k];
        if (col < 0) continue;
        var nm = 'floor_' + HBArt.kc(col), at = this._e4Cell(k % B.w, Math.floor(k / B.w));
        var s = HBArt.spriteW('element', nm, C * 1.004);
        s.setPosition(at);
        fl.addChild(s, 0);
        s._mk = 'floor' + k;
    }
};

// ---- Crates: nắp thùng phủ các ô thùng (lớp phủ khay), nẹp chéo giữa, đĩa đếm cú góc dưới phải
HBBoard.prototype._e4Crate = function (ci) {
    var B = this.B, C = this.C, cells = B.cells[ci], left = B.crateLeft(ci), info = this._cellsInfo(cells);
    var st = HBElem4.crateStage(left), n = HBElem4.cascade(new cc.Node());
    n.setPosition(this._trayPos(ci));
    this.layer.addChild(n, 50);
    var ov = HBElem4.cascade(HBArt.trayOver(st, cells, C));
    n.addChild(ov, 0);
    var dc = this._e4Art(n, 'decal_cross_brace', C * (cells.length > 1 ? 0.78 : 0.6), info.cx * C, -info.cy * C, 2);
    var dia = C * 0.4, px = (info.bx + 1) * C - dia * 0.5 - C * 0.02, py = -(info.by + 1) * C + dia * 0.5 + C * 0.02;
    var cnt = this._e4Count(n, px, py, dia, left, 4, 'crate' + ci);
    this.crates4[ci] = { ci: ci, node: n, over: ov, decal: dc, badge: cnt.badge, label: cnt.label, stage: st, fly: 0, want: false, gone: false,
                         cx: info.cx, cy: info.cy };
};
/** Sự kiện crate {p, x, y, left}: búa bay từ ô bé vừa nuốt tới giữa thùng, đập: nắp nứt thêm, số giảm, thùng rung. */
HBBoard.prototype._e4OnCrate = function (e) {
    var cr = this.crates4[e.p], C = this.C, self = this;
    if (!cr || cr.gone) return;
    var to = cc.p(cr.node.getPositionX() + cr.cx * C, cr.node.getPositionY() - cr.cy * C), from = this._e4Cell(e.x, e.y);
    var h = this._e4Art(this.layer, 'hammer_held', C * 0.42, from.x, from.y + C * 0.3, 92), kh = h._sx || 1;
    var mid = cc.p((from.x + to.x) / 2, Math.max(from.y, to.y) + C * 1.1);
    cr.fly++;
    this._anim++;
    h.runAction(cc.sequence(cc.scaleTo(0.1, kh * 1.25).easing(cc.easeBackOut()),
        cc.spawn(cc.bezierTo(0.34, [from, mid, cc.p(to.x + C * 0.25, to.y + C * 0.35)]).easing(cc.easeSineIn()), cc.rotateBy(0.34, 300)),
        cc.rotateTo(0.06, -50), cc.spawn(cc.rotateTo(0.08, 20), cc.moveBy(0.08, cc.p(-C * 0.2, -C * 0.25))),
        cc.callFunc(function () {
            self._anim--;
            cr.fly--;
            self._e4CrateHit(cr, e.left);
            if (cr.want && cr.fly <= 0) self._e4CrateOpen(e.p);
        }), cc.spawn(cc.scaleTo(0.15, kh * 0.5), cc.fadeOut(0.15)), cc.removeSelf(true)));
};
HBBoard.prototype._e4CrateHit = function (cr, left) {
    var C = this.C, at = cc.p(cr.cx * C, -cr.cy * C);
    if (cr.gone) return;
    var fx = this._e4Art(cr.node, 'fx_hammer_hit', C * 0.7, at.x + C * 0.1, at.y + C * 0.1, 6), kf = fx._sx || 1;
    fx.setScale(kf * 0.5);
    fx.runAction(cc.sequence(cc.scaleTo(0.1, kf * 1.1).easing(cc.easeBackOut()), cc.delayTime(0.08), cc.fadeOut(0.15), cc.removeSelf(true)));
    var st = HBElem4.crateStage(Math.max(1, left));
    if (left > 0 && st !== cr.stage) this._e4CrateStage(cr, st);
    cr.label.setText(String(Math.max(0, left)));
    HBFx.punch(cr.badge, 1.3);
    cr.node.runAction(cc.sequence(cc.rotateBy(0.04, 3), cc.rotateBy(0.08, -6), cc.rotateBy(0.04, 3)));
    HBSound.play('crate_hit');
};
/** Đổi nắp thùng sang nấc st (giữ nẹp / đĩa đếm ở trên). */
HBBoard.prototype._e4CrateStage = function (cr, st) {
    var nv = HBElem4.cascade(HBArt.trayOver(st, this.B.cells[cr.ci], this.C));
    cr.node.addChild(nv, 0);
    cr.over.removeFromParent(true);
    cr.over = nv; cr.stage = st;
};
/** Sự kiện crateOpen {p, ps}: búa đang bay -> chờ búa tới; rồi dăm gỗ bắn, nắp phồng tan, gà / khay dưới nảy ra. */
HBBoard.prototype._e4OnCrateOpen = function (e) {
    var cr = this.crates4[e.p];
    if (!cr || cr.gone) return;
    if (cr.fly > 0) { cr.want = true; return; }
    this._e4CrateOpen(e.p);
};
HBBoard.prototype._e4CrateOpen = function (ci) {
    var cr = this.crates4[ci], C = this.C, B = this.B, k;
    if (!cr || cr.gone) return;
    cr.gone = true;
    var c = cc.p(cr.node.getPositionX() + cr.cx * C, cr.node.getPositionY() - cr.cy * C);
    for (k = 0; k < 5; k++) {
        var s = this._e4Art(this.layer, 'fx_wood_splinters', C * (0.5 + Math.random() * 0.3), c.x, c.y, 93), a = Math.random() * Math.PI * 2, d = C * (0.8 + Math.random() * 0.6);
        s.setRotation(Math.random() * 360);
        s.runAction(cc.sequence(cc.spawn(cc.moveBy(0.5, cc.p(Math.cos(a) * d, Math.sin(a) * d - C * 0.2)).easing(cc.easeOut(2)),
            cc.rotateBy(0.5, (Math.random() - 0.5) * 200), cc.sequence(cc.delayTime(0.25), cc.fadeOut(0.25))), cc.removeSelf(true)));
    }
    if (HBArt.has('element', 'dust_puff')) {
        var dp = this._e4Art(this.layer, 'dust_puff', C * 1.2, c.x, c.y - C * 0.2, 91), kd = dp._sx || 1;
        dp.setScale(kd * 0.5);
        dp.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.4, kd * 1.3), cc.fadeOut(0.4)), cc.removeSelf(true)));
    }
    HBFx.burst(this.layer, c.x, c.y, { n: 6, names: ['sparkle'], r: C * 1.1, size: C * 0.3, z: 94 });
    var n = cr.node;
    n.stopAllActions();
    n.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.22, 1.08), cc.fadeOut(0.22)), cc.removeSelf(true)));
    var j = 0, shown = (this._e4Shown && this._e4Shown[ci]) || [];
    for (k = 0; k < B.C; k++) {
        var cn = this.cats[k];
        if (!cn || cn.isVisible()) continue;
        if (B.catCover[k] < 0 && B.calive[k]) { cn.setVisible(true); HBFx.popIn(cn, 0.12 + 0.04 * (j++ % 6), 0.4, 1); }
    }
    for (k = 0; k < shown.length; k++) {
        var t = this.trays[shown[k]];
        if (t && t.node) HBFx.punch(t.node, 1.08);
    }
    HBSound.play('crate_break');
    this._settled();
};

// ---- Rope: 2 cọc + dây lặp tô màu + đĩa đếm nấc
HBBoard.prototype._e4Rope = function (r) {
    var B = this.B, C = this.C, cs = B.ropeCells[r], k, xs = [], ys = [];
    if (!cs || !cs.length) return;
    for (k = 0; k < cs.length; k++) { xs.push(cs[k] % B.w); ys.push(Math.floor(cs[k] / B.w)); }
    var x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs), y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys);
    var horiz = y0 === y1 || (x1 - x0) >= (y1 - y0), nd = HBElem4.cascade(new cc.Node());
    this.layer.addChild(nd, 29 + y1);
    var rgb = HBArt.TRAY_RGB[B.ropeC[r]] || [255, 255, 255];
    // cọc: cao 0,74 ô, đứng ở hai đầu đoạn ô bị chặn (cách mép ngoài 0,2 ô); dây buộc ngang nút thừng trên cọc
    var pi = HBArt.info('element', 'rope_post'), pb = pi && pi.bbox ? pi.bbox : [0, 0, 79, 118], ph = C * 0.74;
    // nút thừng trên cọc (đo ảnh kit rope_post: hàng trắng 62..113, alpha 9..225) cao hơn tâm alpha 0,137 chiều cao
    var pw = ph * (pb[2] - pb[0]) / (pb[3] - pb[1]), knot = ph * 0.137;
    var a, b, mid, thick = C * 0.2, L;
    if (horiz) {
        var yy = -(y0 + 0.5) * C;
        a = cc.p((x0 + 0.2) * C, yy); b = cc.p((x1 + 0.8) * C, yy);
        L = b.x - a.x;
        mid = cc.p((a.x + b.x) / 2, yy + knot);
        var strip = this._e4Strip(nd, 'rope_tile_h', true, L, thick, mid.x, mid.y, 1, rgb);
    } else {
        var xx = (x0 + 0.5) * C;
        a = cc.p(xx, -(y0 + 0.22) * C); b = cc.p(xx, -(y1 + 0.78) * C);
        L = a.y - b.y;
        mid = cc.p(xx, (a.y + b.y) / 2);
        strip = this._e4Strip(nd, 'rope_tile_v', false, L, thick, mid.x, mid.y, 1, rgb);
    }
    var p1 = this._e4Art(nd, 'rope_post', pw, a.x, a.y, 2), p2 = this._e4Art(nd, 'rope_post', pw, b.x, b.y, 2);
    var cnt = this._e4Count(nd, mid.x, mid.y, C * 0.38, B.ropeLeft[r], 4, 'rope' + r);
    this.ropes4[r] = { node: nd, strip: strip, posts: [p1, p2], badge: cnt.badge, label: cnt.label, mid: mid, horiz: horiz, fly: 0,
                       cut: false, left: B.ropeLeft[r] };
};
/** Sự kiện rope {r, left}: kéo màu dây bay từ ô bé cầm kéo vừa nuốt tới đĩa đếm, cắt "xoẹt"; hết nấc -> dây đứt. */
HBBoard.prototype._e4OnRope = function (e) {
    var R = this.ropes4[e.r], C = this.C, self = this, B = this.B;
    if (!R || R.cut) return;
    var src = this._e4Sc || { x: 0, y: 0 }, from = this._e4Cell(src.x, src.y), to = R.mid, nm = 'scissors_' + HBArt.kc(B.ropeC[e.r]);
    if (!HBArt.has('element', nm)) nm = 'scissors_white';
    var s = this._e4Art(this.layer, nm, C * 0.42, from.x, from.y + C * 0.3, 92), ks = s._sx || 1;
    var midp = cc.p((from.x + to.x) / 2, Math.max(from.y, to.y) + C * 1.0);
    R.fly++;
    this._anim++;
    s.runAction(cc.sequence(cc.scaleTo(0.1, ks * 1.25).easing(cc.easeBackOut()),
        cc.spawn(cc.bezierTo(0.34, [from, midp, cc.p(to.x, to.y + C * 0.05)]).easing(cc.easeSineIn()), cc.rotateBy(0.34, 360)),
        cc.scaleTo(0.06, ks * 1.2, ks * 0.8), cc.scaleTo(0.06, ks),
        cc.callFunc(function () {
            self._anim--;
            R.fly--;
            R.left = e.left;
            if (!R.cut) {
                R.label.setText(String(Math.max(0, e.left)));
                HBFx.punch(R.badge, 1.3);
                if (HBArt.has('element', 'fx_rope_snap')) {
                    var f = self._e4Art(R.node, 'fx_rope_snap', C * 0.6, to.x, to.y, 6), kf = f._sx || 1;
                    f.setScale(kf * 0.5);
                    f.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.25, kf * 1.2), cc.fadeOut(0.25)), cc.removeSelf(true)));
                }
                HBSound.play('rope_cut');
                if (e.left <= 0) self._e4RopeCut(e.r);
            }
        }), cc.spawn(cc.scaleTo(0.12, ks * 0.4), cc.fadeOut(0.12)), cc.removeSelf(true)));
};
HBBoard.prototype._e4RopeCut = function (r) {
    var R = this.ropes4[r], C = this.C, k;
    if (!R || R.cut) return;
    R.cut = true;
    // dây đứt giữa: 2 nửa xoay rơi + mờ; cọc lún xuống tan trong bụi; đĩa đếm nảy tan
    var ch = R.strip.getChildren();
    for (k = 0; k < ch.length; k++) {
        var left = R.horiz ? ch[k].getPositionX() < 0 : ch[k].getPositionY() > 0, sg = left ? -1 : 1;
        ch[k].runAction(cc.sequence(cc.delayTime(0.04), cc.spawn(cc.moveBy(0.45, R.horiz ? cc.p(sg * C * 0.25, -C * 0.5) : cc.p(C * 0.3 * sg, sg * C * 0.2)).easing(cc.easeIn(2)),
            cc.rotateBy(0.45, sg * 35), cc.fadeOut(0.45))));
    }
    for (k = 0; k < R.posts.length; k++) {
        var p = R.posts[k];
        p.runAction(cc.sequence(cc.delayTime(0.15), cc.spawn(cc.moveBy(0.35, cc.p(0, -C * 0.25)).easing(cc.easeIn(2)), cc.fadeOut(0.35))));
        if (HBArt.has('element', 'dust_puff')) {
            var dp = this._e4Art(R.node, 'dust_puff', C * 0.7, p.getPositionX(), p.getPositionY() - C * 0.25, 5), kd = dp._sx || 1;
            dp.setScale(kd * 0.4); dp.setOpacity(0);
            dp.runAction(cc.sequence(cc.delayTime(0.2), cc.spawn(cc.fadeIn(0.08), cc.scaleTo(0.35, kd * 1.2)), cc.fadeOut(0.25)));
        }
    }
    R.badge.runAction(cc.spawn(cc.scaleTo(0.2, (R.badge._sx || 1) * 1.4), cc.fadeOut(0.2)));
    R.label.runAction(cc.fadeOut(0.15));
    R.node.runAction(cc.sequence(cc.delayTime(0.7), cc.removeSelf(true)));
    HBSound.play('rope_snap');
    this._settled();
};

// ---- Barricade: cột (ô điều khiển, chặn mãi) + thanh sọc dài theo số ô còn lại + đầu bo
HBBoard.prototype._e4Bar = function (b) {
    var B = this.B, C = this.C, x = B.barX[b], y = B.barY[b], nd = HBElem4.cascade(new cc.Node()), at = this._e4Cell(x, y);
    var st = HBElem4.BAR_STEP[B.barD[b]], ylo = Math.max(y, y + st[1] * B.barLeft[b]);
    this.layer.addChild(nd, 29 + ylo);
    var post = this._e4Art(nd, 'barricade_post', C * 0.86, at.x, at.y + C * 0.02, 3);
    post._mk = 'bar' + b;
    var R = { node: nd, post: post, rail: null, cap: null, left: B.barLeft[b], st: st, x: x, y: y };
    this.bars4[b] = R;
    this._e4BarRail(b, B.barLeft[b]);
};
/** Dựng lại thanh rào b dài `left` ô (từ tâm ô điều khiển tới hết ô cuối bị chặn), đầu bo ở mũi. */
HBBoard.prototype._e4BarRail = function (b, left) {
    var R = this.bars4[b], C = this.C, st = R.st, horiz = st[1] === 0, at = this._e4Cell(R.x, R.y);
    if (R.rail) { R.rail.removeFromParent(true); R.rail = null; }
    if (R.cap) { R.cap.removeFromParent(true); R.cap = null; }
    R.left = left;
    if (left <= 0) return;
    // trục hiển thị: x phải, y LÊN (ô y xuống nên bước dọc đổi dấu); thanh ngang buộc ngang biển sọc của cột (ảnh kit
    // barricade_post: biển sọc hàng 84..150, tâm cao hơn tâm alpha 0,068 chiều cao cột 0,907 ô -> +0,08 ô)
    var ux = st[0], uy = -st[1], L = left * C + C * 0.34, thick = C * 0.3, ry = at.y + C * 0.08;
    var cx = at.x + ux * L / 2, cy = (horiz ? ry : at.y) + uy * L / 2;
    R.rail = this._e4Strip(R.node, horiz ? 'barricade_tile_h' : 'barricade_tile_v', horiz, L, thick, cx, cy, 1);
    var tipX = at.x + ux * L, tipY = (horiz ? ry : at.y) + uy * L;
    var cap = this._e4Art(R.node, 'barricade_rail_end', thick * 1.25, tipX - ux * thick * 0.35, tipY - uy * thick * 0.35, 2);
    if (ux < 0) cap.setScaleX(-cap.getScaleX());
    if (uy > 0) cap.setRotation(-90);
    else if (uy < 0) cap.setRotation(90);
    R.cap = cap;
};
/** Sự kiện bar {bs: [chỉ số, còn lại, ...]}: mọi rào ngắn 1 ô - thanh dựng lại ngắn hơn, bụi tung ở ô vừa thoáng, cột rung. */
HBBoard.prototype._e4OnBar = function (e) {
    var k, C = this.C;
    for (k = 0; k + 1 < e.bs.length; k += 2) {
        var b = e.bs[k], left = e.bs[k + 1], R = this.bars4[b];
        if (!R) continue;
        var fx = R.x + R.st[0] * (left + 1), fy = R.y + R.st[1] * (left + 1), at = this._e4Cell(fx, fy);
        this._e4BarRail(b, left);
        if (HBArt.has('element', 'dust_puff')) {
            var dp = this._e4Art(R.node, 'dust_puff', C * 0.75, at.x, at.y, 6), kd = dp._sx || 1;
            dp.setScale(kd * 0.4);
            dp.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.35, kd * 1.15), cc.sequence(cc.delayTime(0.15), cc.fadeOut(0.2))), cc.removeSelf(true)));
        }
        if (R.cap) HBFx.punch(R.cap, 1.2);
        R.post.runAction(cc.sequence(cc.rotateBy(0.05, 4), cc.rotateBy(0.1, -8), cc.rotateBy(0.05, 4)));
    }
    HBSound.play('barricade');
    this._settled();
};

// ================================================================================== trang trí khay (cả khi dựng lại sau shrinker)
HBBoard.prototype._e4Tray = function (i) {
    var B = this.B, t = this.trays[i];
    if (!t || t.stone) return;
    if (B.gates[i]) this._e4Gates(i);
    if (B.myst[i] > 0) this._e4Secret(i);
};
/** Cổng một chiều: mỗi mép có cờ -> thanh gỗ dọc mép ô (trong viền khay) + biển cấm vào giữa thanh, mũi tên chỉ vào khay. */
HBBoard.prototype._e4Gates = function (i) {
    var B = this.B, C = this.C, t = this.trays[i], g = B.gates[i], key, j;
    t.gates4 = [];
    for (key in g) {
        if (!g.hasOwnProperty(key)) continue;
        var lx = +key.split(',')[0], ly = +key.split(',')[1], m = g[key];
        for (j = 0; j < HBElem4.GATE_SIDES.length; j++) {
            var S = HBElem4.GATE_SIDES[j];
            if (!(m & S[0])) continue;
            var horiz = S[2] !== 0, cx = (lx + 0.5) * C + S[1] * C * 0.4, cy = -(ly + 0.5) * C - S[2] * C * 0.4;
            var rl = horiz ? this._e4Art(t.node, 'gate_rail_h', C * 0.8, cx, cy, 4) : this._e4ArtH(t.node, 'gate_rail_v', C * 0.8, cx, cy, 4);
            var sg = this._e4Art(t.node, 'gate_no_entry', C * 0.34, cx, cy, 5);
            sg.setRotation(S[3]);
            sg._mk = 'gate' + i + '_' + lx + '_' + ly + '_' + S[0];
            t.gates4.push(rl, sg);
        }
    }
};
/** Khay bí ẩn: khăn chần phủ cả khay (che ngăn + huy hiệu màu), dấu ? giữa, đĩa đếm số khay còn phải xong ở góc huy hiệu. */
HBBoard.prototype._e4Secret = function (i) {
    var B = this.B, C = this.C, t = this.trays[i], cells = B.cells[i];
    var ov = HBElem4.cascade(HBArt.trayOver('secret_cover', cells, C));
    t.node.addChild(ov, 8);
    var q = this._e4Art(t.node, 'decal_question', C * 0.34, t.cx * C, -t.cy * C, 9);
    HBFx.breathe(q, 0.06, 1.4);
    var dia = C * 0.4, px = (t.bx + 1) * C - dia * 0.5 - C * 0.02, py = -(t.by + 1) * C + dia * 0.5 + C * 0.02;
    var cnt = this._e4Count(t.node, px, py, dia, B.myst[i], 10, 'secret' + i);
    t.secret = { over: ov, q: q, badge: cnt.badge, label: cnt.label };
};
/** Sự kiện mystery {p, left, open}: số giảm (nảy); lộ -> khăn bay lên tan, dấu ? nổ lấp lánh, khay nảy. */
HBBoard.prototype._e4OnMystery = function (e) {
    var t = this.trays[e.p], C = this.C, k;
    if (!t || !t.secret) return;
    var S = t.secret;
    if (!e.open) {
        S.label.setText(String(Math.max(0, e.left)));
        HBFx.punch(S.badge, 1.3);
        S.q.runAction(cc.sequence(cc.rotateBy(0.05, 10), cc.rotateBy(0.1, -20), cc.rotateBy(0.05, 10)));
        HBSound.play('mystery_tick');
        return;
    }
    t.secret = null;
    var parts = [S.over, S.q, S.badge, S.label];
    for (k = 0; k < parts.length; k++) {
        var p = parts[k];
        p.stopAllActions();
        p.runAction(cc.sequence(cc.delayTime(0.03 * k), cc.spawn(cc.moveBy(0.35, cc.p(0, C * 0.5)).easing(cc.easeSineIn()),
            cc.scaleTo(0.35, (p._sx || 1) * 1.1), cc.fadeOut(0.35)), cc.removeSelf(true)));
    }
    var w = cc.p(t.node.getPositionX() + t.cx * C, t.node.getPositionY() - t.cy * C);
    HBFx.burst(this.layer, w.x, w.y, { n: 9, names: ['sparkle'], r: C * 1.2, size: C * 0.32, z: 72 });
    HBFx.punch(t.node, 1.08);
    HBSound.play('mystery_open');
    this._syncTray(e.p);
};

// ================================================================================== sự kiện lõi đợt 4
/** Trả true nếu đã xử lý (crate / crateOpen / rope / bar / mystery). */
HBBoard.prototype._e4Event = function (e) {
    if (e.t === 'crate') { this._e4OnCrate(e); return true; }
    if (e.t === 'crateOpen') {
        (this._e4Shown = this._e4Shown || {})[e.p] = e.ps || [];
        this._e4OnCrateOpen(e);
        return true;
    }
    if (e.t === 'rope') { this._e4OnRope(e); return true; }
    if (e.t === 'bar') { this._e4OnBar(e); return true; }
    if (e.t === 'mystery') { this._e4OnMystery(e); return true; }
    return false;
};
