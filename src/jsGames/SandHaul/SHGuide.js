// FILE: src/jsGames/SandHaul/SHGuide.js
/**
 * NPC hướng dẫn của Sky Sand (anh 15/11: "chưa có tutorial, nên thêm npc hướng dẫn cách chơi" + "booster khi bấm dùng chỉ hiện
 * text khó nhìn, tôi muốn focus vào những đối tượng hướng tới và có npc đứng ra chỉ dẫn"; lượt 2: "tutorial phần nào thì phần
 * đó sáng lên, ví dụ nói về tranh thì tranh và way sáng" + "lúc nói về tranh thì npc đứng thấp tránh đè vào way và đường băng").
 * Art vòng tut (trang sh_npc, nhóm 'tut', GEO.tut): nhân vật điều phối nhiều tư thế (neo = giữa 2 đế giày), bóng thoại LIỀN
 * MỘT MẢNH tut_bubble1 (đuôi trái; thiếu khung thì về 9-slice cũ), tay chỉ + gợn chạm, vòng soi.
 *
 * Mọi thứ trên stage của bàn (toạ độ stage, y LÊN, thu theo banner như bàn). Soi (dim): 'apron' | 'track' | 'pic' hoặc
 * mảng các nhóm đó — lớp tối phủ cả màn, nguyên khối vật đang nói NÂNG lên trên lớp tối (board.guideNodes) -> chỉ nó sáng.
 * o.over: lớp tối phủ CẢ HUD + hàng đạo cụ (z DIM_HUD, hướng dẫn màn 1); không thì dưới HUD (chỉ dẫn đạo cụ: ô đạo cụ sáng để
 * bấm lại = huỷ). Chỗ đứng o.at (board.guideSpots, anh 15/11 "vị trí đặt cũng nên gần (nhưng ko đè) với khu giới thiệu"):
 * 'above' = trên đường lăn, chân sát mép trên sân đỗ, đầu dưới đáy tranh (nói về sân đỗ chỉ xuống / về tranh chỉ lên) |
 * 'under' = ngay dưới đường lăn (nói về đường lăn chỉ lên); đổi chỗ = NPC nhảy sang. NPC luôn động (nhún thở + chớp mắt),
 * không cười há miệng / không liếc (luật NPC).
 *
 *   var g = SHGuide.create(board);
 *   g.say({ pose, text, at, dim, over, target: fn() -> {x, y} | null, auto: giây, next });
 *   g.update(dt);  g.hide();  g.bye();  g.destroy();
 */
var SHGuide = (function () {
    var DIM = 75, DIM_HUD = 105, TOP = 140, NPC_H = 255, BUB_S = 0.86, TXT = 38, TYPE_CPS = 40;
    var NAVY = [20, 44, 112], DIM_A = 150;

    function G(board) {
        this.b = board;
        this.root = null;
        this.dim = null;
        this.lifted = [];
        this.cur = null;
        this.at = '';
        this._dimKey = '';
        this._t = 0;
        this._blink = 2.5;
        this._tap = 0;
    }

    G.prototype._ensure = function () {
        if (this.root) return;
        SHArt.need('tut');
        var b = this.b, st = b.stage, SX = b.SX || 0;
        this.root = new cc.Node();
        st.addChild(this.root, TOP);
        this.dimH = b.HH + 800;
        this.dim = new cc.LayerColor(cc.color(6, 14, 38, 255), 1080 + 2 * SX + 400, this.dimH);
        this.dim.setPosition(-SX - 200, -400);
        this.dim.setOpacity(0);
        st.addChild(this.dim, DIM);
        var T = SHArt.GEO.tut.npc, fi = T.f.npc_idle;
        this.ns = NPC_H / T.h;                                   // NPC cao ~NPC_H px trên màn, art nào cũng vậy
        this.nw = fi ? fi[0] * this.ns : NPC_H * 0.5;
        this.spots = b.guideSpots(NPC_H);
    };

    function has(name) { return !!SHArt.GEO.tut.npc.f[name]; }

    /** Đổi tư thế tại chỗ (giữ vị trí hiện tại của NPC). */
    G.prototype._npc = function (pose) {
        if (!has(pose)) pose = pose === 'npc_point_u' ? 'npc_explain' : 'npc_idle';
        var F = SHArt.GEO.tut.npc.f[pose], x = this.pos.x, y = this.pos.y;
        if (this.npc && this.npc.getParent()) {
            if (this.pose === pose) return;
            x = this.npc.getPositionX();
            y = this.npc.getPositionY();
            this.npc.removeFromParent(true);
        }
        this.pose = pose;
        var s = this.ns, n = SHArt.sprite(pose, s);
        n.setAnchorPoint(F[2], F[3]);
        n.setPosition(x, y);
        this.root.addChild(n, 2);
        n.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.75, s * 0.985, s * 1.02).easing(cc.easeSineInOut()),
                                                 cc.scaleTo(0.75, s, s).easing(cc.easeSineInOut()))));
        this.npc = n;
    };

    /**
     * Bóng thoại bên phải NPC, liền một mảnh: tut_bubble2 (đuôi giữa cạnh trái, đặt ngang mặt) | tut_bubble1 (đuôi dưới-trái).
     * Bóng nằm gọn trong dải [sp.b0, sp.b1] của chỗ đứng (không lấn phần đang soi). Chữ HIỆN TỪNG KÝ TỰ (anh 15/11 "câu hướng
     * dẫn dùng hiệu ứng xuất hiện từng chữ"): mỗi dòng một nhãn neo TRÁI, đặt sẵn theo bề ngang cả dòng (căn giữa khi đủ chữ) ->
     * gõ dần không xô chữ; TYPE_CPS ký tự / giây, bắt đầu khi bóng bung xong (_type, update).
     */
    G.prototype._bubble = function (str, delay) {
        if (this.bub && this.bub.getParent()) this.bub.removeFromParent(true);
        var T = SHArt.GEO.tut, B2 = T.bubble2 && SHArt.has('tut_bubble2'), B = B2 ? T.bubble2 : T.bubble1, node = new cc.Node(), i;
        if (node.setCascadeOpacityEnabled) node.setCascadeOpacityEnabled(true);
        node.addChild(SHArt.sprite(B2 ? 'tut_bubble2' : 'tut_bubble1', BUB_S), 0);
        var R = B.text, lines = String(str).split('\n'), labs = [], ws = [], wmax = 1;
        for (i = 0; i < lines.length; i++) {
            var lb = SHArt.label(lines[i], TXT, { color: NAVY, outline: false, shadow: false, ax: 0 });
            ws.push(lb.textW());
            wmax = Math.max(wmax, ws[i]);
            labs.push(lb);
        }
        var bw = (R[2] - R[0]) * BUB_S, bh = (R[3] - R[1]) * BUB_S, lh = TXT * 1.2;
        var k = Math.min(1, bw / wmax, bh / (lines.length * lh));
        var tx = ((R[0] + R[2]) * 0.5 - B.size[0] * 0.5) * BUB_S, ty = (B.size[1] * 0.5 - (R[1] + R[3]) * 0.5) * BUB_S;
        for (i = 0; i < labs.length; i++) {
            labs[i].setScale(k);
            labs[i].setPosition(tx - ws[i] * k * 0.5, ty + ((labs.length - 1) * 0.5 - i) * lh * k);
            labs[i].setText('');
            node.addChild(labs[i], 2);
        }
        this._type = { labs: labs, lines: lines, n: 0, total: lines.join('').length, wait: (delay || 0.12) + 0.18 };
        var sp = this.spots[this.at], fx = sp.x + this.nw * 0.42, fy = sp.y + NPC_H * 0.7;   // mép phải mặt NPC
        // mũi đuôi (tip, px khung y xuống) chĩa vào mặt NPC; thân bóng kẹp trong dải b0..b1
        var cx = fx - (B.tip[0] - B.size[0] * 0.5) * BUB_S, cy = fy - (B.size[1] * 0.5 - B.tip[1]) * BUB_S;
        var by0 = (B.size[1] * 0.5 - B.body[3]) * BUB_S, by1 = (B.size[1] * 0.5 - B.body[1]) * BUB_S;   // đáy / đỉnh thân so với tâm
        if (sp.b1 !== undefined && cy + by1 > sp.b1) cy = sp.b1 - by1;
        if (sp.b0 !== undefined && cy + by0 < sp.b0) cy = sp.b0 - by0;
        node.setPosition(cx, cy);
        this.root.addChild(node, 3);
        SHFx.popIn(node, delay || 0.12, 0.6);
        this.bub = node;
    };

    /** Gõ chữ: hiện thêm ký tự theo thời gian; all = hiện hết ngay (chạm bóng thoại lúc đang gõ). Trả true khi đã đủ chữ. */
    G.prototype._typeStep = function (dt, all) {
        var ty = this._type;
        if (!ty) return true;
        if (!all) {
            if (ty.wait > 0) { ty.wait -= dt; return false; }
            ty.n = Math.min(ty.total, ty.n + dt * TYPE_CPS);
        } else ty.n = ty.total;
        var left = Math.floor(ty.n);
        for (var i = 0; i < ty.labs.length; i++) {
            var L = ty.lines[i], c = Math.max(0, Math.min(L.length, left));
            if (ty.labs[i]._shown !== c) { ty.labs[i]._shown = c; ty.labs[i].setText(L.substr(0, c)); }
            left -= L.length;
        }
        if (ty.n >= ty.total) { this._type = null; return true; }
        return false;
    };

    function dimKey(mode, over) {
        return (over ? 'H' : 'B') + (!mode ? '-' : [].concat(mode).join('+'));
    }

    /**
     * Soi (anh 15/11 "làm khung đen che phần thừa cũng hơi xấu, nhìn rõ hình vết cắt"): lớp tối phủ CẢ màn, các vật đang nói
     * ('apron' sân đỗ + vòng viền, 'track' đường lăn + đường băng + máy bay trên đó, 'pic' tranh + khung + chân) NÂNG NGUYÊN
     * KHỐI lên trên lớp tối (giữ thứ tự z gốc) -> mép sáng = mép chính vật đó, không còn đường cắt thẳng / khung chữ nhật.
     * Đổi kiểu soi khi đang tối: tắt nhanh -> đổi -> bật.
     */
    G.prototype._light = function (mode, over) {
        var key = dimKey(mode, over), self = this;
        if (key === this._dimKey) return;
        var wasOn = this._dimKey && this._dimKey.charAt(1) !== '-';
        this._dimKey = key;
        function apply() {
            var L = mode ? self.b.guideNodes([].concat(mode)) : [], zs = [], i;
            self._unlift();
            self.dim.setLocalZOrder(over ? DIM_HUD : DIM);
            for (i = 0; i < L.length; i++) if (zs.indexOf(L[i].getLocalZOrder()) < 0) zs.push(L[i].getLocalZOrder());
            zs.sort(function (a, c) { return a - c; });
            for (i = 0; i < L.length; i++) {
                var z = L[i].getLocalZOrder();
                self.lifted.push({ n: L[i], z: z });
                L[i].setLocalZOrder((over ? DIM_HUD : DIM) + 1 + zs.indexOf(z));   // thứ hạng z gốc: lớp nào trên vẫn trên
            }
            self.dim.runAction(cc.fadeTo(0.22, mode ? DIM_A : 0));
        }
        this.dim.stopAllActions();
        if (wasOn) this.dim.runAction(cc.sequence(cc.fadeTo(0.12, 0), cc.callFunc(apply)));
        else apply();
    };

    G.prototype._unlift = function () {
        for (var i = 0; i < this.lifted.length; i++) this.lifted[i].n.setLocalZOrder(this.lifted[i].z);
        this.lifted = [];
    };

    G.prototype._clearMarks = function () {
        if (this.hand && this.hand.getParent()) this.hand.removeFromParent(true);
        if (this.ring && this.ring.getParent()) this.ring.removeFromParent(true);
        for (var i = 0; this.rings && i < this.rings.length; i++) if (this.rings[i].getParent()) this.rings[i].removeFromParent(true);
        this.hand = this.ring = null;
        this.rings = [];
    };

    function ringSp() {
        var r = SHArt.sprite('tut_ring', 0.62);
        r.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.45, 0.7).easing(cc.easeSineInOut()),
                                                 cc.scaleTo(0.45, 0.6).easing(cc.easeSineInOut()))));
        return r;
    }

    /**
     * Tay chỉ (đầu ngón trỏ = điểm đích) + vòng soi thở quanh đích. o.rings (hàm -> [{x, y}]) = vòng soi quanh MỌI đích chọn
     * được (anh 15/11: Quick Fill "nhiều máy bay trên taxiway mà chỉ khoanh tròn 1 cái thì hơi khó hiểu"), tay vẫn chỉ 1 chiếc.
     */
    G.prototype._marks = function (o) {
        var H = SHArt.GEO.tut.hand;
        if (!o.rings) {
            this.ring = ringSp();
            this.root.addChild(this.ring, 4);
        }
        var hd = SHArt.sprite('tut_hand', 0.8);
        hd.setAnchorPoint(H.tip[0] / H.size[0], 1 - H.tip[1] / H.size[1]);
        this.root.addChild(hd, 6);
        this.hand = hd;
        this._tap = 0;
    };

    /**
     * Một câu nói. o: {pose, text, at ('above' / 'under'), dim ('apron' / 'track' / 'pic' / mảng / null), over (tối cả HUD), target
     * (hàm -> {x, y} stage | null, đích động thì tay đi theo), auto (giây tự sang câu sau -> o.next()), next}.
     */
    G.prototype.say = function (o) {
        this._ensure();
        var first = !this.cur || !this.npc, at = o.at || 'above', sp = this.spots[at], moved = !first && at !== this.at, self = this;
        this.cur = o;
        this._t = o.auto || 0;
        this.at = at;
        if (first) {
            this.pos = { x: sp.x - 360, y: sp.y };
            this._npc(o.pose || 'npc_idle');
            this.npc.runAction(cc.moveTo(0.35, cc.p(sp.x, sp.y)).easing(cc.easeBackOut()));
            SHSound.play('popup');
        } else {
            this._npc(o.pose || 'npc_idle');
            if (moved) {                              // nhảy sang chỗ đứng mới (một cú nhún), bóng thoại hiện khi đáp
                this.npc.runAction(cc.sequence(cc.jumpTo(0.42, cc.p(sp.x, sp.y), 70, 1),
                                                cc.callFunc(function () { SHFx.squash(self.npc, self.ns); })));
            }
        }
        this.pos = { x: sp.x, y: sp.y };
        this._bubble(o.text, moved ? 0.4 : first ? 0.2 : 0.08);
        this._light(o.dim || null, !!o.over);
        this._clearMarks();
        if (o.target) this._marks(o);
        this.update(0);
    };

    /** Ẩn ngay (huỷ đạo cụ / dùng xong / hết màn). */
    G.prototype.hide = function () {
        if (!this.root) return;
        this.cur = null;
        this._clearMarks();
        if (this.bub && this.bub.getParent()) this.bub.removeFromParent(true);
        if (this.npc && this.npc.getParent()) this.npc.removeFromParent(true);
        this.bub = this.npc = null;
        this._type = null;
        this.pose = '';
        this._dimKey = '';
        this._unlift();
        this.dim.stopAllActions();
        this.dim.runAction(cc.fadeTo(0.18, 0));
    };

    /** Chào kết: tư thế cổ vũ rồi lui ra trái. */
    G.prototype.bye = function () {
        if (!this.root || !this.npc) return;
        var self = this;
        this.cur = { bye: true };
        this._clearMarks();
        this._dimKey = '';
        this._unlift();
        this.dim.stopAllActions();
        this.dim.runAction(cc.fadeTo(0.18, 0));
        if (this.bub && this.bub.getParent()) this.bub.removeFromParent(true);
        this.bub = null;
        this._type = null;
        this._npc('npc_cheer');
        this.npc.runAction(cc.sequence(cc.delayTime(0.7), cc.moveBy(0.35, cc.p(-380, 0)).easing(cc.easeBackIn()),
                                       cc.callFunc(function () { if (self.cur && self.cur.bye) self.hide(); })));
    };

    G.prototype.active = function () { return !!(this.cur && !this.cur.bye); };

    /**
     * Câu khoá chạm (o.lock, hướng dẫn màn 1 bước 2-3; anh 15/11: "npc đang hướng dẫn clear tranh mà ấn vào máy bay vẫn hoạt
     * động"): chạm bất kỳ đâu trên bàn KHÔNG bấm máy bay — đang gõ chữ thì hiện hết câu, xong rồi thì sang câu sau.
     */
    G.prototype.locked = function () { return !!(this.cur && !this.cur.bye && this.cur.lock); };
    G.prototype.tapAny = function () {
        if (this._type) this._typeStep(0, true);
        else if (this.cur && this.cur.auto) this._t = 0.0001;
    };

    /** Chạm trúng NPC / bóng thoại (toạ độ stage): đang gõ chữ -> hiện hết câu; xong rồi -> câu sau (chỉ câu tự sang). */
    G.prototype.tapAt = function (x, y) {
        var o = this.cur;
        if (!o || o.bye || !this.bub) return false;
        var bx = this.bub.getPositionX(), by = this.bub.getPositionY(), sp = this.spots[this.at];
        var hit = (Math.abs(x - bx) < 300 && Math.abs(y - by) < 120) || (Math.abs(x - sp.x) < this.nw * 0.5 && y > sp.y && y < sp.y + NPC_H);
        if (!hit) return false;
        if (this._type) { this._typeStep(0, true); return true; }       // đang gõ: hiện hết câu
        if (!o.auto) return false;
        this._t = 0.0001;
        return true;
    };

    G.prototype.update = function (dt) {
        if (!this.root || !this.cur || this.cur.bye) return;
        var o = this.cur;
        // chớp mắt: chỉ tư thế đứng (khung blink = idle nhắm mắt)
        if ((this.pose === 'npc_idle' || this.pose === 'npc_blink') && this.npc.getNumberOfRunningActions() <= 1) {   // không chớp giữa cú nhảy / trượt vào
            this._blink -= dt;
            if (this._blink <= 0) {
                if (this.pose === 'npc_idle') { this._npc('npc_blink'); this._blink = 0.13; }
                else { this._npc('npc_idle'); this._blink = 2.2 + Math.random() * 1.8; }
            }
        }
        if (o.rings) {
            var R = o.rings() || [], j;
            for (j = 0; j < R.length; j++) {
                if (!this.rings[j]) { this.rings[j] = ringSp(); this.root.addChild(this.rings[j], 4); }
                this.rings[j].setVisible(true);
                this.rings[j].setPosition(R[j].x, R[j].y);
            }
            for (; j < this.rings.length; j++) this.rings[j].setVisible(false);
        }
        if (this.hand && o.target) {
            var p = o.target();
            if (!p) { this.hand.setVisible(false); if (this.ring) this.ring.setVisible(false); }
            else {
                this.hand.setVisible(true);
                if (this.ring) {
                    this.ring.setVisible(true);
                    this.ring.setPosition(p.x, p.y);
                }
                // nhịp chạm 1,1 s: đưa tay vào (0 -> 0,35), ấn (0,35 -> 0,5) + gợn, rút ra
                this._tap = (this._tap + dt) % 1.1;
                var k = this._tap, off = k < 0.35 ? 46 * (1 - k / 0.35) : k < 0.5 ? 0 : 46 * Math.min(1, (k - 0.5) / 0.4);
                this.hand.setPosition(p.x + off * 0.7, p.y - off);
                var press = k >= 0.35 && k < 0.5;
                this.hand.setScale(press ? 0.74 : 0.8);
                if (press && k - dt < 0.35) SHFx.pop(this.root, 'tut_ripple', p.x, p.y, 5, 0.2, 0.55, 0.45);
            }
        }
        var typed = this._typeStep(dt, false);
        if (o.auto && this._t > 0 && typed) {
            this._t -= dt;
            if (this._t <= 0) { if (o.next) o.next(); else this.bye(); }
        }
    };

    G.prototype.destroy = function () {
        this._unlift();
        this.cur = null;
    };

    return { create: function (board) { return new G(board); } };
})();
