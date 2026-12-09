// FILE: src/jsGames/AnimalLudo/ALBoard.js
/**
 * ALBoard — bàn cờ: nền đảo nổi, ô đặc biệt, quân, vòng chọn, hiệu ứng. Toạ độ con = pixel ảnh nền (ALData), y lật
 * (node.y = 1024 - y); ALPlay co cả node theo màn. Hai mép trái / phải nối thêm dải nền lật gương (máy 20:9 rộng hơn ảnh).
 * Quân đứng theo vị trí HÌNH (_vr) — logic ALGame đi trước, play(e) diễn từng sự kiện rồi mới cập nhật _vr; hết hàng đợi
 * thì sync() kéo mọi quân về đúng trạng thái logic (lưới an toàn).
 * Nền theo đảo (o.bg, bàn riêng mỗi đảo cùng toạ độ các ô ALData.LOOP). Quân bị đứng (đóng băng / trúng độc) nhuộm màu tới khi hết lượt bị
 * đứng; ô cát lún của thằn lằn là sprite chông nhuộm màu cát đặt lên ô.
 * Quân = node vị trí (n) > bóng (n._shadow, nằm đất, mang vòng màu phe) + thân (n._body: nảy lên khi nhảy, nghiêng theo hướng
 * đi, thở khi đứng) > hình (n._sp: nhún / giãn, nhuộm). Quân không bệ (anh 30/10: "thú chơi trên bàn thì ko nên có bàn đứng
 * dưới chân"), phân phe bằng vòng màu dưới chân. Hình đổi khung theo nhịp nhảy (ALArt.anim: 0 đứng, 1 lấy đà, 2 trên không,
 * 3 tiếp đất) và lật mặt theo hướng đi; atlas cũ không có khung thì đứng một hình pc_ như trước.
 */
var ALBoard = cc.Node.extend({
    ctor: function (game, o) {
        this._super();
        this.g = game;
        this.o = o;              // { animal, lv, bossLv, bg }
        this.setCascadeOpacityEnabled(true);
        this._build();
    },

    P: function (x, y) { return cc.p(x, ALData.H - y); },

    /** Phóng cả bàn z lần quanh tâm đảo (x 768, y ảnh 500); ALPlay gọi một lần lúc dựng. */
    zoom: function (z) {
        this._z = z;
        this._ox = 768 * (1 - z);
        this._oy = (ALData.H - 500) * (1 - z);
        this.setScale(z);
        this.setPosition(this._ox, this._oy);
    },

    /**
     * Điểm ảnh (x, y) của bàn đổi ra toạ độ stage (= toạ độ HUD) sau khi phóng, tính cả camera ALPlay (node _cam bọc bàn);
     * raw: bỏ qua camera.
     */
    toStage: function (x, y, raw) {
        var z = this._z || 1;                          // vị trí gốc, không theo rung (shake)
        var sx = (this._ox || 0) + x * z, sy = (this._oy || 0) + (ALData.H - y) * z, c = this._cam;
        if (raw || !c) return cc.p(sx, sy);
        var f = c.getScale();
        return cc.p(c.getPositionX() + sx * f, c.getPositionY() + sy * f);
    },

    _build: function () {
        var bg = ALArt.image(this.o.bg || 'bg_board.jpg');
        bg.setAnchorPoint(0, 0);
        this.addChild(bg, 0);
        // hai mép máy rộng: dải EDGE px ngoài cùng lặp gương xen kẽ ra tới 480 px (bàn B36 vẽ đảo kín gần tới mép: gương cả
        // 480 px thì lộ huy hiệu / rương lật ngược ngoài bảng HUD; mép ngoài cùng chỉ còn trời / vách)
        var tex = bg.getTexture(), EXT = 480, EG = Math.min(EXT, ALData.EDGE || EXT);
        if (tex) {
            for (var q = 0; q * EG < EXT; q++) {
                var w = Math.min(EG, EXT - q * EG), fl = q % 2 === 0;
                var l = new cc.Sprite(tex, cc.rect(fl ? 0 : EG - w, 0, w, ALData.H));
                // chồng 1 px lên dải bên trong: bàn phóng lẻ điểm ảnh thì khe giữa hai dải lộ nền trời thành vạch dọc
                l.setFlippedX(fl); l.setAnchorPoint(1, 0); l.setPosition(-q * EG + 1, 0);
                this.addChild(l, 0);
                var r = new cc.Sprite(tex, cc.rect(fl ? ALData.W - w : ALData.W - EG, 0, w, ALData.H));
                r.setFlippedX(fl); r.setAnchorPoint(0, 0); r.setPosition(ALData.W + q * EG - 1, 0);
                this.addChild(r, 0);
            }
        }
        // ô đặc biệt (cửa chuồng vẽ sẵn trên nền)
        var names = ALData.TILE_ART || { safe: 'tile_shield', portal: ['tile_portal', 'tile_portal2'], trap: ['tile_spikes', 'tile_spikes2'] };
        var used = { portal: 0, trap: 0 };
        this._glows = [];
        for (var key in ALData.TILES) {
            if (!ALData.TILES.hasOwnProperty(key)) continue;
            var t = ALData.TILES[key], i = +key;
            // ô cửa làn vẽ sẵn trên nền -> bỏ qua; riêng ô DASH (cửa làn đỏ / vàng) phủ tl_dash vẽ lại (anh 31/10 "Dash trên bàn chơi
            // vẫn icon cũ, xấu")
            if (ALData.isDoor(i) && !(t === 'dash' && ALData.TILE_ART && ALData.TILE_ART.dash)) continue;
            var nm = names[t];
            if (!nm) continue;
            if (typeof nm !== 'string') nm = nm[used[t]++ % 2];
            var c = ALData.LOOP[i], fs = ALData.tileFit(i);
            var sp = ALArt.sprite(nm);
            ALArt.fit(sp, fs[0], fs[1]);
            sp.setPosition(this.P(c[0], c[1]));
            this.addChild(sp, 2);
            var gl = ALArt.sprite(nm);
            gl.setScale(sp.getScale());
            gl.setPosition(sp.getPosition());
            ALArt.additive(gl);
            gl.setOpacity(0);
            gl.runAction(cc.sequence(cc.delayTime(i * 0.07), cc.callFunc(function (n) {
                n.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.9, 90), cc.fadeTo(0.9, 0))));
            }, this, gl)));
            this.addChild(gl, 3);
        }
        // quân
        this.pieces = [];
        for (var s = 0; s < 4; s++) {
            var seat = this.g.seats[s], row = [];
            for (var k = 0; k < seat.p.length; k++) row.push(this._makePiece(s, k));
            this.pieces.push(row);
        }
        this._marks = [];
        this._sand = {};
        this.sync();
    },

    _frameFor: function (s) {
        var o = this.o;
        if (s === 0) return ALArt.pieceName(o.animal, o.lv, 'red');
        return ALArt.pieceName(this.g.seats[s].boss.id, o.bossLv, ALData.COLORS[s]);
    },

    _makePiece: function (s, k) {
        var n = new cc.Node();
        var body = new cc.Node();
        body.setCascadeOpacityEnabled(true);
        n.addChild(body, 1);
        n._body = body;
        var king = s > 0 && this.g.seats[s].boss.king;
        var lv = s === 0 ? this.o.lv : this.o.bossLv, id = s === 0 ? this.o.animal : this.g.seats[s].boss.id;
        var fr = ALArt.anim(id, lv, king);
        var sp = fr ? new cc.Sprite(fr[0]) : ALArt.sprite(this._frameFor(s));
        // khung nhảy chung một khổ có lề trong suốt: đo theo phần có hình của khung đứng
        var cs = fr ? fr[0].getRect() : sp.getContentSize();
        // trùm đảo to hơn quân LV3 ~1/3, cao tới 112 (quân thường 84); bàn ô to (B36) quân to theo ALData.PIECE_K
        var pk = ALData.PIECE_K || 1, wantW = (king ? 112 : [0, 64, 68, 86][lv]) * pk, maxH = (king ? ALData.KING_H || 112 : 84) * pk;
        var sc = wantW / Math.max(1, cs.width);
        if (cs.height * sc > maxH) sc = maxH / cs.height;
        sp.setScale(sc);
        sp.setAnchorPoint(0.5, 0.1);
        body.addChild(sp, 1);
        n._sp = sp;
        n._sc = sc;
        n._h = cs.height * sc;
        n._frames = fr;
        n._pose = 0;
        n._nl = ALArt.faceLeft(id);
        // bóng dưới chân: ở lại mặt đất, co lại khi thân nảy lên. Node bóng mang cả vòng tối lẫn vòng màu phe (team_ring
        // trắng nhuộm màu ghế) -> nhảy / bay về chuồng co / ẩn cùng nhau
        var sh = new cc.Node(), shx = wantW * 0.8 / 86;
        sh.setScale(shx, shx * 0.36);
        sh.setPosition(0, 2);
        n.addChild(sh, -1);
        n._shadow = sh; n._shx = shx; n._shy = shx * 0.36;
        var dk = ALArt.sprite('ring_fill');
        dk.setColor(cc.color(12, 8, 24));
        dk.setOpacity(90);
        sh.addChild(dk, 0);
        var trgb = ALData.RGB[ALData.COLORS[s]], tm = ALArt.sprite(ALArt.has('team_ring') ? 'team_ring' : 'ring_fill');
        tm.setColor(cc.color(trgb[0], trgb[1], trgb[2]));
        tm.setScale(1.06);
        sh.addChild(tm, 1);
        // quay mặt vào giữa đảo
        var d0 = ALData.DEN[ALData.COLORS[s]][k];
        this._faceTo(n, d0[0] < 768);
        // thở: thân phồng nhẹ theo chiều cao, lệch pha mỗi quân (RepeatForever phải ở ngoài cùng -> chạy trong callFunc)
        body.runAction(cc.sequence(cc.delayTime(((s * 3 + k) * 0.29) % 1.6), cc.callFunc(function () {
            body.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.8, 1, 1.035).easing(cc.easeSineInOut()),
                cc.scaleTo(0.8, 1, 1).easing(cc.easeSineInOut()))));
        })));
        // vòng chọn dưới chân
        var ring = ALArt.sprite('ring_fill');
        ring.setScale(0.9, 0.42);
        ring.setPosition(0, 2);
        ring.setVisible(false);
        n.addChild(ring, 0);
        n._ring = ring;
        if (king) {
            // hào quang trùm: vòng sáng cộng màu phe nhấp nháy dưới chân
            var rgb = ALData.RGB[ALData.COLORS[s]], au = ALArt.sprite('ring_fill');
            ALArt.additive(au);
            au.setColor(cc.color(rgb[0], rgb[1], rgb[2]));
            au.setScale(1.15, 0.55);
            au.setPosition(0, 4);
            au.setOpacity(150);
            au.runAction(cc.repeatForever(cc.sequence(cc.spawn(cc.scaleTo(0.7, 1.35, 0.64), cc.fadeTo(0.7, 70)),
                cc.spawn(cc.scaleTo(0.7, 1.15, 0.55), cc.fadeTo(0.7, 150)))));
            n.addChild(au, 0);
            n._aura = au;
        }
        // giáp: cầu khiên xanh trùm quanh quân (anh 31/10 "vẽ quả cầu xanh bao quanh nhìn cho dễ thay vì chỉ có icon khiên nhỏ");
        // lớp thứ hai (ROYAL ARMOR đảo 2-5) là vỏ cầu ngoài to hơn, mờ hơn, xoay ngược chiều
        var ow = Math.max(wantW, n._h) * ALBoard.ORB_K / 256;
        n._guard = this._orbSprite(body, n._h * 0.46, ow, 230, 3);
        n._guard2 = this._orbSprite(body, n._h * 0.46, ow * 1.16, 150, 4);
        n._s = s; n._k = k; n._stun = '';
        this.addChild(n, 100);
        return n;
    },

    /** Đổi khung nhảy (0 đứng, 1 lấy đà, 2 trên không, 3 tiếp đất); quân không có khung thì bỏ qua. */
    _pose: function (n, k) {
        if (!n._frames || n._pose === k) return;
        n._pose = k;
        n._sp.setSpriteFrame(n._frames[k]);
    },

    /** Quay mặt sang phải (right) / trái: lật hình, tính cả hình gốc quay trái. */
    _faceTo: function (n, right) {
        if (n._right === right) return;
        n._right = right;
        n._sp.setFlippedX(right ? n._nl : !n._nl);
    },

    /** Quay mặt theo đường từ x0 tới x1 (đi dọc thì giữ hướng cũ). */
    _faceMove: function (n, x0, x1) {
        if (x1 > x0 + 2) this._faceTo(n, true);
        else if (x1 < x0 - 2) this._faceTo(n, false);
    },

    /**
     * Quân k ghế s đứng ở quãng r: quay mặt về hướng đi tới (anh 31/10: "các nhân vật khi đứng trên ô luôn phải quay về hướng
     * đi tới", vd hổ ở ô xuất quay ngược — bước nhảy từ chuồng ra đi sang trái, ô kế lại bên phải). Nhìn ô kế; đoạn đi thẳng
     * dọc thì nhìn xa tới ô đầu tiên lệch ngang; cuối làn nhìn về vương miện. Trong chuồng (r < 0) giữ hướng (nhìn vào giữa đảo).
     */
    _faceAhead: function (s, k, r) {
        // trong chuồng: quay vào giữa đảo như lúc dựng bàn (anh 31/10 "thú bị đá về chuồng xoay ngược hướng với thú khác")
        if (r < 0) {
            var d0 = ALData.DEN[ALData.COLORS[s]][k];
            if (this.pieces[s][k] && d0) this._faceTo(this.pieces[s][k], d0[0] < 768);
            return;
        }
        var n = this.pieces[s][k], col = ALData.COLORS[s], c0 = ALData.cell(col, r), x;
        if (!n || !c0) return;
        for (var q = r + 1; q <= ALData.END; q++) {
            x = ALData.cell(col, q)[0];
            if (Math.abs(x - c0[0]) > 2) { this._faceTo(n, x > c0[0]); return; }
        }
        x = ALData.CROWN[0];
        if (Math.abs(x - c0[0]) > 2) this._faceTo(n, x > c0[0]);
    },

    /** Vị trí nền (x, y ảnh) của quân k ghế s ở quãng r. */
    spot: function (s, k, r) {
        var col = ALData.COLORS[s];
        if (r < 0) return ALData.DEN[col][k];
        return ALData.cell(col, r);
    },

    _place: function (n, x, y) {
        n.setPosition(this.P(x, y));
        n.setLocalZOrder(100 + Math.round(y));
    },

    /** Kéo mọi quân về đúng trạng thái logic (vị trí, giáp). */
    sync: function () {
        for (var s = 0; s < 4; s++) {
            var seat = this.g.seats[s];
            for (var k = 0; k < seat.p.length; k++) {
                var n = this.pieces[s][k], p = seat.p[k], c = this.spot(s, k, p.r);
                n.stopActionByTag(7);
                n._vr = p.r;
                this._place(n, c[0], c[1]);
                this._faceAhead(s, k, p.r);
                n._sp.setRotation(0);
                n._sp.setScale(n._sc);
                n._sp.setOpacity(255);
                // thân về đất (trừ lúc đang nảy "sẵn sàng" / ăn mừng — tag 21, cờ _bob)
                n._hopping = false;
                if (!n._bob) { n._body.setPosition(0, 0); this._pose(n, 0); }
                n._body.setRotation(0);
                n._shadow.setScale(n._shx, n._shy);
                n._shadow.setVisible(true);
                n._guard.setVisible(n._guard._on);              // warp ẩn cầu khiên lúc bay
                n._guard2.setVisible(n._guard2._on);
                this.setStun(s, k, p.stun > 0 ? p.sk : '');
                this.setGuard(s, k, p.guard);
            }
        }
        var ci;
        for (ci in this.g.sand) if (this.g.sand.hasOwnProperty(ci) && !this._sand[ci]) this.setSand(+ci, true);
        for (ci in this._sand) if (this._sand.hasOwnProperty(ci) && !this.g.sand[ci]) this.setSand(+ci, false);
    },

    /** Một vỏ cầu khiên (al_fx fx_shield) con của body ở cao y, cỡ k (scale), độ đục op; ẩn tới khi setGuard bật. */
    _orbSprite: function (body, y, k, op, z) {
        var o = ALArt.sprite('fx_shield');
        o.setPosition(0, y);
        o.setVisible(false);
        o._k = k; o._op = op; o._on = false;
        body.addChild(o, z);
        return o;
    },

    /**
     * Khiên quanh quân: n = số lớp (true = 1, false = 0). Bật: cầu nảy bung ra rồi phập phồng + xoay chậm; tắt (khiên vỡ):
     * cầu phồng to rồi tan + sao xanh bắn ra.
     */
    setGuard: function (s, k, n) {
        n = n === true ? 1 : n === false ? 0 : (n | 0);
        var pc = this.pieces[s][k];
        this._orb(pc, pc._guard2, n >= 2, -1);
        this._orb(pc, pc._guard, n >= 1, 1);
    },

    _orb: function (pc, o, on, dir) {
        if (on === o._on) return;
        o._on = on;
        o.stopAllActions();
        var k = o._k;
        if (on) {
            o.setVisible(true);
            o.setOpacity(0);
            o.setScale(k * 0.4);
            o.runAction(cc.sequence(cc.spawn(cc.fadeTo(0.2, o._op), cc.scaleTo(0.3, k).easing(cc.easeBackOut())), cc.callFunc(function () {
                o.runAction(cc.repeatForever(cc.sequence(cc.spawn(cc.scaleTo(0.9, k * 1.04).easing(cc.easeSineInOut()), cc.fadeTo(0.9, o._op * 0.75)),
                    cc.spawn(cc.scaleTo(0.9, k).easing(cc.easeSineInOut()), cc.fadeTo(0.9, o._op)))));
                o.runAction(cc.repeatForever(cc.rotateBy(10, 360 * dir)));
            })));
            return;
        }
        o.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.22, k * 1.35).easing(cc.easeSineOut()), cc.fadeOut(0.22)), cc.hide()));
        this.puff(pc.getPositionX(), ALData.H - pc.getPositionY() - o.getPositionY(), [140, 220, 255]);
    },

    _stunRgb: function (kind) { return kind === 'frost' ? [140, 200, 255] : kind === 'poison' ? [150, 255, 120] : [255, 255, 255]; },

    /** Nhuộm quân bị đứng: 'frost' xanh băng, 'poison' xanh độc, '' bỏ nhuộm. */
    setStun: function (s, k, kind) {
        var n = this.pieces[s][k], c = this._stunRgb(kind);
        n._sp.stopActionByTag(13);
        n._sp.setColor(cc.color(c[0], c[1], c[2]));
        if (kind && n._stun !== kind) {
            var p = n.getPosition();
            this.puff(p.x, ALData.H - p.y, c);
        }
        n._stun = kind;
        // chữ SKIP trên đầu (dựng một lần, bật / tắt)
        if (kind && !n._skip) {
            n._skip = ALArt.label('SKIP', 24, { color: [255, 255, 255] });
            n._skip.setPosition(0, n._h * 0.86 + 40);
            n._body.addChild(n._skip, 4);
        }
        if (n._skip) {
            n._skip.setVisible(!!kind);
            if (kind) n._skip.setTextColor(c);
        }
    },

    /** Ô cát lún ở ô vòng ngoài ci: hiện / mất. */
    setSand: function (ci, on) {
        var sp = this._sand[ci];
        if (!on) {
            if (sp) {
                delete this._sand[ci];
                sp.stopAllActions();
                sp.runAction(cc.sequence(cc.spawn(cc.fadeOut(0.25), cc.scaleTo(0.25, sp.getScale() * 0.6)), cc.removeSelf()));
            }
            return;
        }
        if (sp) return;
        var c = ALData.LOOP[ci], fs = ALData.tileFit(ci);
        var art = ALData.TILE_ART;
        sp = ALArt.sprite(art ? art.sand : 'tile_spikes2');
        ALArt.fit(sp, fs[0], fs[1]);
        var k = sp.getScale();
        if (!art) sp.setColor(cc.color(240, 196, 120));      // bàn cũ: ô chông nhuộm cát
        sp.setPosition(this.P(c[0], c[1]));
        sp.setScale(0.05);
        sp.runAction(cc.scaleTo(0.25, k).easing(cc.easeBackOut()));
        this.addChild(sp, 4);
        this._sand[ci] = sp;
        this.puff(c[0], c[1], [240, 200, 130]);
    },

    // ------------------------------------------------------------------ chọn quân
    /**
     * Đánh dấu các nước đi được: vòng dưới quân nhún + vòng đích nhỏ. moves = g.moves (hoặc danh sách k). spot: phải chọn một
     * trong nhiều quân (anh 31/10 "cho cả bàn tối chỉ để lại 2 con thú sáng") — màn tối phủ cả bàn, quân chọn được + vòng đích
     * nổi lên trên màn tối (lớp SPOT_Z + y, dưới hiệu ứng 1900+), unmark trả lớp cũ.
     */
    mark: function (s, list, targets, kicks, spot) {
        this.unmark();
        if (spot) this._spot(true);
        for (var i = 0; i < list.length; i++) {
            var n = this.pieces[s][list[i]];
            if (spot) n.setLocalZOrder(ALBoard.SPOT_Z + 1 + Math.round((ALData.H - n.getPositionY()) * 0.4));
            n._ring.setVisible(true);
            n._ring.stopAllActions();
            n._ring.setOpacity(255);
            n._ring.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.35, 120), cc.fadeTo(0.35, 255))));
            n._sp.stopActionByTag(9);
            var bob = cc.repeatForever(cc.sequence(cc.moveTo(0.28, 0, 7).easing(cc.easeSineOut()), cc.moveTo(0.28, 0, 0).easing(cc.easeSineIn())));
            bob.setTag(9);
            n._sp.runAction(bob);
            this._marked = this._marked || [];
            this._marked.push(n);
            if (targets && targets[i]) {
                var t = targets[i], m = ALArt.sprite('ring_fill');
                m.setScale(0.62, 0.3);
                m.setPosition(this.P(t[0], t[1]));
                m.setOpacity(200);
                m.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.4, 0.75, 0.36), cc.scaleTo(0.4, 0.62, 0.3))));
                this.addChild(m, spot ? ALBoard.SPOT_Z : 99);
                this._marks.push(m);
                m._k = list[i];
                if (kicks && kicks[i]) {
                    // nước đá được: vòng đỏ + chữ KICK nhún
                    m.setColor(cc.color(255, 110, 80));
                    var kf = ALArt.sprite('fx_kick'), kk = ALBoard.KICK_MARK_W / kf.getContentSize().width;
                    kf.setScale(kk);
                    kf.setRotation(-8);
                    kf.setPosition(this.P(t[0], t[1] + 34));
                    kf.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.3, kk * 1.16), cc.scaleTo(0.3, kk))));
                    this.addChild(kf, 2100);
                    this._marks.push(kf);
                    kf._k = list[i];
                }
            }
        }
    },

    /** Màn tối phủ bàn lúc chọn quân (dựng một lần, dùng lại). */
    _spot: function (on) {
        var v = this._veil;
        if (!v && !on) return;
        if (!v) {
            v = this._veil = new cc.LayerColor(cc.color(8, 6, 20), ALData.W * 3, ALData.H * 3);
            v.setPosition(-ALData.W, -ALData.H);
            this.addChild(v, ALBoard.SPOT_Z - 1);
        }
        v.stopAllActions();
        v.setVisible(on);
        v.setOpacity(0);
        if (on) v.runAction(cc.fadeTo(0.2, ALBoard.SPOT_OP));
    },

    unmark: function () {
        var ms = this._marked || [];
        this._spot(false);
        for (var i = 0; i < ms.length; i++) {
            ms[i].setLocalZOrder(100 + Math.round(ALData.H - ms[i].getPositionY()));
            ms[i]._ring.stopAllActions();
            ms[i]._ring.setVisible(false);
            ms[i]._sp.stopActionByTag(9);
            ms[i]._sp.setPosition(0, 0);
        }
        this._marked = [];
        for (i = 0; i < this._marks.length; i++) this._marks[i].removeFromParent(true);
        this._marks = [];
    },

    /**
     * Ô dưới điểm chạm p (toạ độ thế giới) cần giải thích (tooltip): { kind, x, y, color } với kind = loại ô đặc biệt
     * (ALData.TILES), 'sand' (cát lún đang có), 'start' (ô xuất quân), 'lane' (làn về chuồng), 'home' (vương miện giữa đảo);
     * ô thường / ngoài bàn thì null.
     */
    tileAt: function (p) {
        var lp = this.convertToNodeSpace(p), x = lp.x, y = ALData.H - lp.y, R = ALData.CELL_R, bd = R * R, best = null, i, c, d, col;
        var cr = ALData.CROWN, hr = ALData.HOME_R;
        if ((x - cr[0]) * (x - cr[0]) + (y - cr[1]) * (y - cr[1]) < hr * hr) return { kind: 'home', x: cr[0], y: cr[1] };
        for (i = 0; i < ALData.LOOP.length; i++) {
            c = ALData.LOOP[i];
            d = (c[0] - x) * (c[0] - x) + (c[1] - y) * (c[1] - y);
            if (d < bd) { bd = d; best = { ci: i, x: c[0], y: c[1] }; }
        }
        for (col in ALData.LANE) {
            if (!ALData.LANE.hasOwnProperty(col)) continue;
            for (i = 0; i < ALData.LANE[col].length; i++) {
                c = ALData.LANE[col][i];
                d = (c[0] - x) * (c[0] - x) + (c[1] - y) * (c[1] - y);
                if (d < bd) { bd = d; best = { lane: col, x: c[0], y: c[1] }; }
            }
        }
        if (!best) return null;
        if (best.lane) return { kind: 'lane', x: best.x, y: best.y, color: best.lane };
        if (this.g.sand[best.ci]) return { kind: 'sand', x: best.x, y: best.y };
        var t = ALData.TILES[best.ci];
        if (t) return { kind: t, x: best.x, y: best.y };
        for (i = 0; i < ALData.COLORS.length; i++) {
            if (ALData.START[ALData.COLORS[i]] === best.ci) return { kind: 'start', x: best.x, y: best.y, color: ALData.COLORS[i] };
        }
        return null;
    },

    /** Quân của ghế s gần điểm chạm p (toạ độ thế giới) nhất trong list k, -1 nếu không trúng. Chạm vòng đích cũng tính. */
    pick: function (s, list, p) {
        var best = -1, bd = 1e9, lp = this.convertToNodeSpace(p);
        for (var i = 0; i < list.length; i++) {
            var n = this.pieces[s][list[i]], np = n.getPosition();
            var dx = lp.x - np.x, dy = lp.y - (np.y + n._h * 0.4), d = dx * dx + dy * dy;
            if (d < bd && Math.abs(dx) < 46 && Math.abs(dy) < n._h * 0.5 + 26) { bd = d; best = list[i]; }
        }
        if (best >= 0) return best;
        for (i = 0; i < this._marks.length; i++) {
            var mp = this._marks[i].getPosition();
            if (Math.abs(lp.x - mp.x) < 30 && Math.abs(lp.y - mp.y) < 26) return this._marks[i]._k;
        }
        return -1;
    },

    // ------------------------------------------------------------------ hoạt cảnh
    /**
     * Quân nhảy theo path (các r), mỗi ô dt giây: lấy đà nhún, thân nảy lên (bóng ở lại đất co lại), nghiêng theo hướng đi,
     * đáp thì nhún; ô cuối bụi tung. pounce = bước cuối là cú VỒ đá quân: dừng lấy đà, nhảy cao giãn người, đáp nện (bụi +
     * sóng). Trả thời lượng.
     */
    hop: function (s, k, path, dt, high, pounce) {
        if (!path.length) return 0;
        // lấy đà chỉ ở quân người chơi (lượt boss là lúc chờ: giữ nhịp nhanh)
        var n = this.pieces[s][k], body = n._body, sh = n._shadow, self = this, acts = [], lead = s === 0 ? 0.05 : 0, total = lead;
        var px = n.getPositionX(), h0 = high ? 30 : 16;
        acts.push(cc.callFunc(function () { n._hopping = true; if (lead) self._crouch(n, lead); }));
        if (lead) acts.push(cc.delayTime(lead));
        for (var i = 0; i < path.length; i++) {
            var last = i === path.length - 1, big = last && !!pounce, c = this.spot(s, k, path[i]), to = this.P(c[0], c[1]);
            if (big) {
                acts.push(cc.callFunc(function () { self._crouch(n, 0.08); }));
                acts.push(cc.delayTime(0.08));
                total += 0.08;
            }
            var d = big ? Math.max(0.26, dt * 2.4) : dt, hh = big ? 72 : h0, lean = to.x > px + 2 ? 9 : to.x < px - 2 ? -9 : 0;
            // khung: lấy đà (trừ bước đầu đã nhún sẵn / cú vồ đã thu người) -> trên không -> tiếp đất ở nửa sau quãng rơi
            var crouched = big || (i === 0 && lead);
            acts.push(cc.callFunc(function (node, m) {
                self._faceMove(n, m.x0, m.x1);
                self._pose(n, m.c ? 2 : 1);
            }, this, { x0: px, x1: to.x, c: crouched }));
            var poses = cc.sequence(cc.delayTime(crouched ? 0 : d * 0.15), cc.callFunc(function () { self._pose(n, 2); }),
                cc.delayTime(d * (crouched ? 0.6 : 0.45)), cc.callFunc(function () { self._pose(n, 3); }));
            px = to.x;
            var mv = cc.moveTo(d, to);
            var up = cc.targetedAction(body, cc.sequence(cc.moveTo(d * 0.5, 0, hh).easing(cc.easeSineOut()),
                cc.moveTo(d * 0.5, 0, 0).easing(cc.easeSineIn())));
            var tilt = cc.targetedAction(body, cc.sequence(cc.rotateTo(d * 0.45, big ? lean * 1.6 : lean), cc.rotateTo(d * 0.55, 0)));
            var shade = cc.targetedAction(sh, cc.sequence(cc.scaleTo(d * 0.5, n._shx * 0.5, n._shy * 0.5), cc.scaleTo(d * 0.5, n._shx, n._shy)));
            if (big || (i === 0 && lead)) {
                // bước đầu trả dáng sau cú nhún lấy đà; cú vồ giãn người trên không
                var str = big ? cc.sequence(cc.scaleTo(d * 0.4, n._sc * 0.86, n._sc * 1.2), cc.scaleTo(d * 0.6, n._sc))
                    : cc.scaleTo(d * 0.5, n._sc);
                acts.push(cc.spawn(mv, up, tilt, shade, poses, cc.targetedAction(n._sp, str)));
            } else {
                acts.push(cc.spawn(mv, up, tilt, shade, poses));
            }
            acts.push(cc.callFunc(function (node, info) {
                node.setLocalZOrder(100 + Math.round(info.y));
                ALSound.sfx('hop');
                self._squash(node, info.big ? 1.34 : info.last ? 1.2 : 1.1);
                if (info.last) { self.dust(info.x, info.y, info.big); node._hopping = false; self._faceAhead(s, k, info.r); }
            }, this, { x: c[0], y: c[1], last: last, big: big, r: path[i] }));
            total += d;
        }
        var seq = cc.sequence(acts);
        seq.setTag(7);
        n.runAction(seq);
        n._vr = path[path.length - 1];
        return total;
    },

    /** Nhún khi đáp: bè ra amt (1.1 nhẹ .. 1.34 nện), nảy lại hơi cao rồi về dáng. */
    _squash: function (n, amt) {
        amt = amt || 1.12;
        n._sp.stopActionByTag(11);
        this._pose(n, 3);
        var self = this, sc = n._sc, a = cc.sequence(cc.scaleTo(0.045, sc * amt, sc * (2 - amt)),
            cc.scaleTo(0.07, sc * 0.96, sc * 1.06), cc.scaleTo(0.06, sc),
            cc.callFunc(function () { if (!n._hopping) self._pose(n, 0); }));
        a.setTag(11);
        n._sp.runAction(a);
    },

    /** Lấy đà: thu người xuống trong t giây. */
    _crouch: function (n, t) {
        n._sp.stopActionByTag(11);
        this._pose(n, 1);
        // khung lấy đà đã thu người: nhún bằng scale nhẹ đi
        var a = n._frames ? cc.scaleTo(t, n._sc * 1.05, n._sc * 0.93) : cc.scaleTo(t, n._sc * 1.12, n._sc * 0.84);
        a.setTag(11);
        n._sp.runAction(a);
    },

    /** Bụi tung khi đáp ở ô (x, y ảnh); big = cú nện (nhiều bụi + sóng tròn). */
    dust: function (x, y, big) {
        var cnt = big ? 7 : 3, r = big ? 52 : 28, s0 = big ? 0.2 : 0.13;
        for (var i = 0; i < cnt; i++) {
            var d = ALArt.sprite('ring_fill'), a = i / cnt * Math.PI * 2 + 0.4;
            d.setColor(cc.color(236, 224, 196));
            d.setOpacity(170);
            d.setScale(s0, s0 * 0.6);
            d.setPosition(this.P(x + (big ? 0 : (i - 1) * 10), y + 6));
            this.addChild(d, 98);
            d.runAction(cc.sequence(cc.spawn(cc.moveBy(0.34, Math.cos(a) * r, Math.sin(a) * r * 0.35 + 6).easing(cc.easeSineOut()),
                cc.scaleTo(0.34, s0 * 1.9, s0 * 1.1), cc.fadeOut(0.34)), cc.removeSelf()));
        }
        if (big) {
            var w = ALArt.sprite('ring_fill');
            ALArt.additive(w);
            w.setColor(cc.color(255, 240, 200));
            w.setScale(0.3, 0.13);
            w.setPosition(this.P(x, y + 4));
            this.addChild(w, 98);
            w.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.3, 1.9, 0.8), cc.fadeOut(0.3)), cc.removeSelf()));
        }
    },

    /** Ra quân: lấy đà, bật cao khỏi chuồng giãn người, đáp ô xuất nhún + bụi + loé màu phe. */
    exit: function (s, k) {
        var n = this.pieces[s][k], c = this.spot(s, k, 0), self = this, d = 0.36, rgb = ALData.RGB[ALData.COLORS[s]];
        n.setLocalZOrder(1100);
        n._hopping = true;
        this._faceMove(n, n.getPositionX(), this.P(c[0], c[1]).x);
        var a = cc.sequence(
            cc.callFunc(function () { self._crouch(n, 0.07); }),
            cc.delayTime(0.07),
            cc.spawn(cc.moveTo(d, this.P(c[0], c[1])),
                cc.sequence(cc.callFunc(function () { self._pose(n, 2); }), cc.delayTime(d * 0.6),
                    cc.callFunc(function () { self._pose(n, 3); })),
                cc.targetedAction(n._body, cc.sequence(cc.moveTo(d * 0.5, 0, 82).easing(cc.easeSineOut()),
                    cc.moveTo(d * 0.5, 0, 0).easing(cc.easeSineIn()))),
                cc.targetedAction(n._sp, cc.sequence(cc.scaleTo(d * 0.35, n._sc * 0.88, n._sc * 1.18), cc.scaleTo(d * 0.65, n._sc))),
                cc.targetedAction(n._shadow, cc.sequence(cc.scaleTo(d * 0.5, n._shx * 0.4, n._shy * 0.4),
                    cc.scaleTo(d * 0.5, n._shx, n._shy)))),
            cc.callFunc(function () {
                n._hopping = false;
                n.setLocalZOrder(100 + c[1]);
                self._faceAhead(s, k, 0);
                self._squash(n, 1.26);
                self.dust(c[0], c[1], false);
                self.puff(c[0], c[1], rgb);
                self.flash(c[0], c[1], rgb, 1.1);
            }));
        a.setTag(7);
        n.runAction(a);
        n._vr = 0;
        ALSound.sfx('exit');
        return 0.47;
    },

    /**
     * Quân bị đá văng về chuồng (to < 0): bay vòng cao xoay hai vòng, phình to như lao về phía màn rồi nhỏ lại, kéo vệt sao,
     * đáp chuồng nhún + sao choáng quay trên đầu. Bị đẩy lùi (giáp đỡ, to >= 0): trượt lùi trên đất, nảy thấp, bụi.
     */
    fly: function (s, k, to, delay) {
        var n = this.pieces[s][k], c = this.spot(s, k, to), self = this, home = to < 0, t = home ? 0.62 : 0.3;
        var dst = this.P(c[0], c[1]), back = dst.x > n.getPositionX() ? 10 : -10;
        var acts = [cc.delayTime(delay || 0), cc.callFunc(function () {
            n.setLocalZOrder(1200);
            ALSound.sfx(home ? 'fly' : 'guard');
            if (home) n._shadow.setVisible(false);
            self._pose(n, home ? 2 : 3);
        })];
        if (home) {
            acts.push(cc.spawn(cc.jumpTo(t, dst, 170, 1),
                cc.targetedAction(n._sp, cc.rotateBy(t, 720)),
                cc.targetedAction(n._sp, cc.sequence(cc.scaleTo(t * 0.45, n._sc * 1.45), cc.scaleTo(t * 0.55, n._sc))),
                this._trail(n, t, ALData.RGB[ALData.COLORS[s]])));
        } else {
            acts.push(cc.spawn(cc.moveTo(t, dst).easing(cc.easeSineOut()),
                cc.targetedAction(n._body, cc.sequence(cc.moveTo(t * 0.4, 0, 14), cc.moveTo(t * 0.6, 0, 0))),
                cc.targetedAction(n._body, cc.sequence(cc.rotateTo(t * 0.3, -back), cc.rotateTo(t * 0.7, 0)))));
        }
        acts.push(cc.callFunc(function () {
            n.setLocalZOrder(100 + c[1]);
            n._sp.setRotation(0);
            n._shadow.setVisible(true);
            self._squash(n, home ? 1.3 : 1.15);
            self.dust(c[0], c[1], false);
            if (home) self.dizzy(n);
            self._faceAhead(s, k, to);      // về chuồng: quay vào giữa đảo như các quân khác
        }));
        var a = cc.sequence(acts);
        a.setTag(7);
        n.runAction(a);
        n._vr = to;
        return (delay || 0) + t + 0.03;
    },

    /** Vệt sao màu phe sau quân đang bay (t giây). Trả action chạy song song với cú bay. */
    _trail: function (n, t, rgb) {
        var acts = [], self = this, steps = 8;
        for (var i = 0; i < steps; i++) {
            acts.push(cc.delayTime(t / steps));
            acts.push(cc.callFunc(function () {
                var st = ALArt.sprite('star'), p = n.getPosition();
                st.setScale(0.24);
                st.setColor(cc.color(rgb[0], rgb[1], rgb[2]));
                st.setPosition(p.x, p.y + n._h * 0.45);
                self.addChild(st, 1150);
                st.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.32, 0.05), cc.fadeOut(0.32), cc.rotateBy(0.32, 120)), cc.removeSelf()));
            }));
        }
        return cc.sequence(acts);
    },

    /** Ba ngôi sao choáng quay trên đầu quân vừa bị đá về chuồng. */
    dizzy: function (n) {
        if (n._dizzy) { n._dizzy.stopAllActions(); n._dizzy.removeFromParent(true); n._dizzy = null; }
        var d = new cc.Node();
        d.setCascadeOpacityEnabled(true);
        d.setPosition(0, n._h * 0.92 + 8);
        for (var i = 0; i < 3; i++) {
            var st = ALArt.sprite('star'), a = i / 3 * Math.PI * 2;
            st.setScale(0.17);
            st.setColor(cc.color(255, 236, 120));
            st.setPosition(Math.cos(a) * 17, Math.sin(a) * 17);
            d.addChild(st);
        }
        n._body.addChild(d, 5);
        n._dizzy = d;
        d.runAction(cc.sequence(cc.rotateBy(1.1, 720), cc.fadeOut(0.2), cc.callFunc(function () { n._dizzy = null; }), cc.removeSelf()));
    },

    /** Tới lượt ghế s: các quân đang trên đường nảy nhẹ một cái (sẵn sàng). */
    ready: function (s) {
        var row = this.pieces[s];
        for (var k = 0; k < row.length; k++) {
            var n = row[k];
            if (n._vr < 0 || n._vr > ALData.LAST || n._hopping) continue;
            n._body.stopActionByTag(21);
            n._bob = true;
            var a = cc.sequence(cc.delayTime(k * 0.05), cc.callFunc(function (b, nn) { this._pose(nn, 2); }, this, n),
                cc.moveTo(0.09, 0, 11).easing(cc.easeSineOut()), cc.callFunc(function (b, nn) { this._pose(nn, 3); }, this, n),
                cc.moveTo(0.09, 0, 0).easing(cc.easeSineIn()),
                cc.callFunc(function (b, nn) { nn._bob = false; if (!nn._hopping) this._pose(nn, 0); }, this, n));
            a.setTag(21);
            n._body.runAction(a);
        }
    },

    /** Hết ván: quân phe thắng nhảy ba nhịp, nhịp giữa xoay một vòng. */
    celebrate: function (s) {
        var row = this.pieces[s];
        var jump = function (h) { return cc.sequence(cc.moveTo(0.16, 0, h).easing(cc.easeSineOut()), cc.moveTo(0.16, 0, 0).easing(cc.easeSineIn())); };
        for (var k = 0; k < row.length; k++) {
            var n = row[k];
            n._body.stopActionByTag(21);
            n._bob = true;
            var a = cc.sequence(cc.delayTime(k * 0.09), cc.callFunc(function (b, nn) { this._pose(nn, 2); }, this, n),
                jump(30), jump(46), jump(30), cc.callFunc(function (b, nn) { nn._bob = false; this._pose(nn, 0); }, this, n));
            a.setTag(21);
            n._body.runAction(a);
            n._sp.runAction(cc.sequence(cc.delayTime(k * 0.09 + 0.32), cc.rotateBy(0.32, 360)));
        }
    },

    /**
     * Dịch chuyển qua cổng (anh 31/10 "hiệu ứng di chuyển portal trông rất phèn, làm nó wow và đẹp hơn"; art Codex al_fx fx_vortex
     * / fx_comet): xoáy tím xanh mở dưới chân, quân bị kéo dài nhuộm tím rồi hút xuống + tia sáng bị cuốn vào tâm; loé, sao chổi
     * bay vòng cung tới cổng đích kéo vệt lấp lánh; xoáy đích mở + loé + sóng vòng + cột sáng, quân bật lên nảy, trả màu.
     */
    warp: function (s, k, to) {
        var n = this.pieces[s][k], c = this.spot(s, k, to), sc = n._sc, self = this;
        var a = n.getPosition(), b = this.P(c[0], c[1]), T1 = ALBoard.WARP_IN, T2 = ALBoard.WARP_FLY;
        var V = [190, 140, 255], col0 = this._stunRgb(n._stun);
        n._vr = to;
        ALSound.sfx('portal');
        this._vortex(a, 99 + ALData.H - a.y, T1 + 0.05);
        this._suck(a);
        var act = cc.sequence(
            cc.targetedAction(n._sp, cc.spawn(cc.scaleTo(T1, sc * 0.3, sc * 1.5).easing(cc.easeSineIn()), cc.tintTo(T1, V[0], V[1], V[2]))),
            cc.targetedAction(n._sp, cc.scaleTo(0.08, 0.02, sc * 0.15)),
            cc.callFunc(function () {
                n._shadow.setVisible(false);
                n._guard.setVisible(false);
                n._guard2.setVisible(false);
                self._glow('fxg_flash', cc.p(a.x, a.y + 20), [200, 160, 255], 2000).runAction(cc.sequence(
                    cc.spawn(cc.scaleTo(0.25, 0.8), cc.fadeOut(0.25)), cc.removeSelf()));
                self._comet(cc.p(a.x, a.y + 26), cc.p(b.x, b.y + 26), T2);
                n.setPosition(b);
                n.setLocalZOrder(100 + c[1]);
                self._faceAhead(s, k, to);
            }),
            cc.delayTime(T2),
            cc.callFunc(function () {
                self._vortex(b, 99 + c[1], 0.4);
                self._arrive(b);
                n._shadow.setVisible(true);
                n._guard.setVisible(n._guard._on);
                n._guard2.setVisible(n._guard2._on);
            }),
            cc.targetedAction(n._sp, cc.sequence(cc.delayTime(0.08),
                cc.spawn(cc.scaleTo(0.18, sc * 0.75, sc * 1.35).easing(cc.easeSineOut()), cc.tintTo(0.3, col0[0], col0[1], col0[2])),
                cc.scaleTo(0.1, sc * 1.12, sc * 0.9), cc.scaleTo(0.1, sc)))
        );
        act.setTag(7);
        n.runAction(act);
        return T1 + 0.08 + T2 + 0.3;
    },

    /** Xoáy cổng ở p (fx_vortex cộng sáng, dẹt nằm trên mặt ô, lớp z): bung ra, xoay, giữ hold giây rồi thu lại tắt. */
    _vortex: function (p, z, hold) {
        var nd = new cc.Node(), v = ALArt.sprite('fx_vortex'), k = ALBoard.VORTEX_W / v.getContentSize().width;
        var rg = ALArt.sprite('fxg_ring');
        nd.setPosition(p.x, p.y + 4);
        nd.setScaleY(0.5);
        this.addChild(nd, z);
        ALArt.additive(v);
        ALArt.additive(rg);
        rg.setColor(cc.color(150, 110, 255));
        rg.setScale(0.1);
        nd.addChild(rg, 0);
        rg.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.25, ALBoard.VORTEX_W * 1.15 / 256).easing(cc.easeBackOut()), cc.fadeTo(0.25, 200)),
            cc.delayTime(hold), cc.spawn(cc.scaleTo(0.22, 0.05), cc.fadeOut(0.22))));
        v.setScale(0.1 * k);
        nd.addChild(v, 1);
        v.runAction(cc.repeatForever(cc.rotateBy(0.7, -360)));
        v.runAction(cc.sequence(cc.scaleTo(0.2, k).easing(cc.easeBackOut()), cc.delayTime(hold), cc.spawn(cc.scaleTo(0.22, 0.05 * k), cc.fadeOut(0.22))));
        nd.runAction(cc.sequence(cc.delayTime(0.2 + hold + 0.25), cc.removeSelf()));
    },

    /** Tia lấp lánh quanh p bị cuốn xoáy vào tâm cổng. */
    _suck: function (p) {
        for (var i = 0; i < 7; i++) {
            var a = i / 7 * Math.PI * 2, r = 64 + (i % 3) * 12, gl = this._glow('fxg_glint', cc.p(p.x + Math.cos(a) * r, p.y + 20 + Math.sin(a) * r * 0.6),
                i % 2 ? [150, 220, 255] : [210, 160, 255], 2001);
            gl.setScale(0);
            gl.runAction(cc.sequence(cc.delayTime(i * 0.03), cc.spawn(cc.scaleTo(0.1, 0.16), cc.rotateBy(0.3, 180)),
                cc.spawn(cc.moveTo(0.22, p.x, p.y + 12).easing(cc.easeSineIn()), cc.scaleTo(0.22, 0.03)), cc.removeSelf()));
        }
    },

    /** Sao chổi fx_comet bay vòng cung a -> b trong t giây (đầu chỉ theo hướng bay) + vệt sao lấp lánh rơi lại dọc đường. */
    _comet: function (a, b, t) {
        var dx = b.x - a.x, dy = b.y - a.y, d = Math.sqrt(dx * dx + dy * dy);
        var m = cc.p((a.x + b.x) / 2, (a.y + b.y) / 2 + 70 + d * 0.22);
        var deg = function (p, q) { return -Math.atan2(q.y - p.y, q.x - p.x) * 180 / Math.PI; };
        var cm = this._glow('fx_comet', a, [255, 255, 255], 2002), cs = cm.getContentSize();
        cm.setAnchorPoint(1 - cs.height * 0.5 / cs.width, 0.5);      // neo ở đầu sao chổi (đầu bên phải khung)
        cm.setScale(ALBoard.COMET_W / cs.width);
        cm.setRotation(deg(a, m));
        cm.runAction(cc.sequence(cc.spawn(cc.bezierTo(t, [m, m, b]), cc.rotateTo(t, deg(m, b))), cc.spawn(cc.scaleTo(0.12, 0.05), cc.fadeOut(0.12)),
            cc.removeSelf()));
        for (var i = 1; i <= 6; i++) {
            var u = i / 7, v = 1 - u, w0 = v * v * v, w1 = 3 * v * v * u + 3 * v * u * u, w2 = u * u * u;
            var q = cc.p(w0 * a.x + w1 * m.x + w2 * b.x, w0 * a.y + w1 * m.y + w2 * b.y);
            var gl = this._glow('fxg_glint', q, i % 2 ? [160, 225, 255] : [215, 170, 255], 2001);
            gl.setScale(0);
            gl.runAction(cc.sequence(cc.delayTime(u * t), cc.spawn(cc.scaleTo(0.08, 0.15), cc.rotateBy(0.5, 120)),
                cc.spawn(cc.moveBy(0.42, 0, -16), cc.scaleTo(0.42, 0.02), cc.fadeOut(0.42)), cc.removeSelf()));
        }
    },

    /** Tới cổng đích ở p: loé + sóng vòng + cột sáng tím + sao bung. */
    _arrive: function (p) {
        var fl = this._glow('fxg_flash', cc.p(p.x, p.y + 26), [215, 180, 255], 2000);
        fl.setScale(0.2);
        fl.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.2, 0.95).easing(cc.easeSineOut()), cc.fadeOut(0.3)), cc.removeSelf()));
        var rg = this._glow('fxg_ring', cc.p(p.x, p.y + 6), [140, 200, 255], 1999);
        rg.setScale(0.15, 0.08);
        rg.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.4, 0.75, 0.38).easing(cc.easeSineOut()), cc.sequence(cc.delayTime(0.15), cc.fadeOut(0.25))),
            cc.removeSelf()));
        var pl = this._glow('fxg_pillar', cc.p(p.x, p.y), [180, 130, 255], 1998);
        pl.setAnchorPoint(0.5, 0.05);
        pl.setScale(0.4, 0.1);
        pl.runAction(cc.sequence(cc.scaleTo(0.15, 0.45, 0.7).easing(cc.easeSineOut()), cc.spawn(cc.scaleTo(0.35, 0.2, 0.9), cc.fadeOut(0.35)),
            cc.removeSelf()));
        this.puff(p.x, ALData.H - p.y, [190, 150, 255]);
    },

    /** Hoán đổi hai quân (cáo SWAP). */
    swap: function (s, k, to, vs, vk, vr) {
        var a = this.pieces[s][k], b = this.pieces[vs][vk], self = this;
        var ca = this.spot(s, k, to), cb = this.spot(vs, vk, vr);
        // hai quân vắt chéo qua nhau: thân bay vòng (một cao một thấp), bóng ở lại đất
        var arc = function (n, c, h, ss, kk, rr) {
            return cc.sequence(cc.spawn(cc.moveTo(0.4, self.P(c[0], c[1])),
                cc.targetedAction(n._body, cc.sequence(cc.moveTo(0.2, 0, h).easing(cc.easeSineOut()), cc.moveTo(0.2, 0, 0).easing(cc.easeSineIn()))),
                cc.targetedAction(n._sp, cc.rotateBy(0.4, 360))),
                cc.callFunc(function () {
                    n.setLocalZOrder(100 + c[1]); self._squash(n, 1.2); self.dust(c[0], c[1], false); self._faceAhead(ss, kk, rr);
                }));
        };
        a.runAction(arc(a, ca, 70, s, k, to));
        b.runAction(arc(b, cb, 34, vs, vk, vr));
        a._vr = to; b._vr = vr;
        ALSound.sfx('portal');
        return 0.45;
    },

    /**
     * Cú đá ở ô (x, y ảnh) — anh 31/10: "effect kick xấu, chữ kick cắt nham nhở, sửa lại cho kick ấn tượng hơn". Art Codex al_fx:
     * loé sáng + sóng vòng cộng sáng, mảng nổ comic fx_burst bung xoay, chữ KICK! đập từ to xuống rồi nảy, tia lấp lánh văng
     * ra; rung bàn. amp >= 10 (đá đôi / trùm): nổ to hơn + bụi sao.
     */
    kickFx: function (x, y, amp) {
        var p = this.P(x, y + 30), big = amp >= 10, g = big ? 1.25 : 1, i;
        var fl = this._glow('fxg_flash', p, [255, 230, 150], 1996);
        fl.setScale(0.3 * g);
        fl.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.16, 1.5 * g).easing(cc.easeSineOut()), cc.fadeOut(0.3)), cc.removeSelf()));
        var rg = this._glow('fxg_ring', this.P(x, y), [255, 200, 110], 1995);
        rg.setScale(0.15);
        rg.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.36, 1.05 * g).easing(cc.easeSineOut()),
            cc.sequence(cc.delayTime(0.12), cc.fadeOut(0.24))), cc.removeSelf()));
        var bu = ALArt.sprite('fx_burst'), bk = ALBoard.KICK_BURST_W * g / bu.getContentSize().width;
        bu.setPosition(p);
        bu.setScale(bk * 0.15);
        bu.setRotation(-24);
        this.addChild(bu, 1997);
        bu.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.14, bk).easing(cc.easeBackOut()), cc.rotateTo(0.6, 8)),
            cc.spawn(cc.scaleTo(0.2, bk * 1.12), cc.fadeOut(0.2)), cc.removeSelf()));
        var f = ALArt.sprite('fx_kick'), kk = ALBoard.KICK_W * g / f.getContentSize().width;
        f.setPosition(p.x, p.y + 6);
        f.setScale(kk * 1.9);
        f.setRotation(-7);
        f.setOpacity(0);
        this.addChild(f, 2001);
        f.runAction(cc.sequence(cc.spawn(cc.fadeIn(0.05), cc.scaleTo(0.11, kk * 0.88).easing(cc.easeSineIn())),
            cc.scaleTo(0.07, kk * 1.08), cc.scaleTo(0.06, kk), cc.delayTime(0.42),
            cc.spawn(cc.fadeOut(0.24), cc.moveBy(0.24, 0, 30)), cc.removeSelf()));
        for (i = 0; i < 4; i++) {
            var a = i * Math.PI / 2 + 0.6, gl = this._glow('fxg_glint', cc.p(p.x + Math.cos(a) * 70 * g, p.y + Math.sin(a) * 46 * g),
                [255, 245, 200], 2002);
            gl.setScale(0);
            gl.runAction(cc.sequence(cc.delayTime(0.1 + i * 0.05), cc.spawn(cc.scaleTo(0.12, 0.34), cc.rotateBy(0.3, 45)),
                cc.spawn(cc.scaleTo(0.18, 0), cc.moveBy(0.18, Math.cos(a) * 16, Math.sin(a) * 16)), cc.removeSelf()));
        }
        if (big) this.puff(x, y, [255, 200, 90]);
        ALSound.sfx('kick');
        this.shake(amp || 7);
    },

    /** Vệt sáng al_fx (trắng, nhuộm rgb) vẽ cộng sáng ở p (toạ độ node bàn), lớp z. */
    _glow: function (name, p, rgb, z) {
        var sp = ALArt.sprite(name);
        ALArt.additive(sp);
        sp.setColor(cc.color(rgb[0], rgb[1], rgb[2]));
        sp.setPosition(p);
        this.addChild(sp, z);
        return sp;
    },

    /** Quân bị đá khựng lại: loé trắng + phình nhẹ trong lúc chờ bay (hit-stop). */
    freeze: function (s, k) {
        var n = this.pieces[s][k];
        n._sp.stopActionByTag(13);
        var a = cc.sequence(cc.tintTo(0.02, 255, 255, 255), cc.scaleTo(0.06, n._sc * 1.18, n._sc * 0.9),
            cc.tintTo(0.1, 255, 150, 150), cc.scaleTo(0.08, n._sc), cc.tintTo(0.12, 255, 255, 255));
        a.setTag(13);
        n._sp.runAction(a);
    },

    /** Hào quang vàng dưới quân cuối của người chơi (còn 1 quân là thắng). */
    setLast: function (s, k) {
        var n = this.pieces[s][k];
        if (n._last) return;
        var au = ALArt.sprite('ring_fill');
        ALArt.additive(au);
        au.setColor(cc.color(255, 210, 80));
        au.setScale(1.2, 0.58);
        au.setPosition(0, 4);
        au.runAction(cc.repeatForever(cc.sequence(cc.spawn(cc.scaleTo(0.45, 1.45, 0.7), cc.fadeTo(0.45, 60)),
            cc.spawn(cc.scaleTo(0.45, 1.2, 0.58), cc.fadeTo(0.45, 200)))));
        n.addChild(au, 0);
        n._last = au;
    },

    /** Thắng ván: pháo sao nhiều màu bung từ vương miện giữa bàn. */
    confetti: function () {
        var cols = [[255, 214, 70], [236, 70, 60], [90, 200, 80], [70, 150, 245], [255, 255, 255]];
        for (var i = 0; i < 22; i++) {
            var st = ALArt.sprite('star'), a = i / 22 * Math.PI * 2, r = 160 + (i % 3) * 70, c = cols[i % cols.length];
            st.setScale(0.3 + (i % 4) * 0.06);
            st.setColor(cc.color(c[0], c[1], c[2]));
            st.setPosition(this.P(ALData.CROWN[0], ALData.CROWN[1]));
            this.addChild(st, 2200);
            st.runAction(cc.sequence(cc.delayTime((i % 5) * 0.04),
                cc.spawn(cc.moveBy(0.7, Math.cos(a) * r, Math.sin(a) * r * 0.7 + 40).easing(cc.easeSineOut()), cc.rotateBy(0.7, 300),
                    cc.sequence(cc.delayTime(0.4), cc.fadeOut(0.3))),
                cc.removeSelf()));
        }
        this.flash(ALData.CROWN[0], ALData.CROWN[1], [255, 230, 140], 3.2);
        ALSound.sfx('home');
    },

    /** Loé sáng cộng màu tròn ở ô (vòng hồi chiêu phóng to rồi mờ). */
    flash: function (x, y, rgb, big) {
        var f = ALArt.sprite('ring_fill');
        ALArt.additive(f);
        f.setColor(cc.color(rgb[0], rgb[1], rgb[2]));
        f.setPosition(this.P(x, y));
        f.setScale(0.3);
        this.addChild(f, 1900);
        f.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.32, big || 1.1), cc.fadeOut(0.32)), cc.removeSelf()));
    },

    /** Bụi sao nhỏ (sao chuồng thú) toả ra quanh ô. */
    puff: function (x, y, rgb) {
        for (var i = 0; i < 6; i++) {
            var st = ALArt.sprite('star'), a = i * Math.PI / 3 + 0.3;
            st.setScale(0.22);
            st.setColor(cc.color(rgb[0], rgb[1], rgb[2]));
            st.setPosition(this.P(x, y - 10));
            this.addChild(st, 1950);
            st.runAction(cc.sequence(cc.spawn(cc.moveBy(0.35, Math.cos(a) * 42, Math.sin(a) * 30 + 10).easing(cc.easeSineOut()),
                cc.fadeOut(0.35), cc.scaleTo(0.35, 0.1)), cc.removeSelf()));
        }
    },

    shake: function (amp) {
        if (this._shaking) return;
        this._shaking = true;
        var p = this.getPosition(), self = this;
        this.runAction(cc.sequence(cc.moveBy(0.04, amp, 0), cc.moveBy(0.04, -amp * 2, 0), cc.moveBy(0.04, amp * 1.5, amp * 0.6),
            cc.moveBy(0.04, -amp * 0.5, -amp * 0.6), cc.callFunc(function () { self.setPosition(p); self._shaking = false; })));
    },

    /** Sét đánh xuống quân: cột sáng + loé trắng. */
    thunder: function (s, k) {
        var n = this.pieces[s][k], p = n.getPosition();
        for (var i = 0; i < 3; i++) {
            var b = ALArt.sprite('ring_fill');
            ALArt.additive(b);
            b.setColor(cc.color(200, 230, 255));
            b.setScale(0.25, 6);
            b.setPosition(p.x + (i - 1) * 6, p.y + 250);
            b.setOpacity(0);
            this.addChild(b, 1990);
            b.runAction(cc.sequence(cc.delayTime(i * 0.05), cc.fadeIn(0.04), cc.fadeOut(0.25), cc.removeSelf()));
        }
        var x = p.x, y = ALData.H - p.y;
        this.flash(x, y, [190, 220, 255], 1.8);
        this.shake(9);
        ALSound.sfx('thunder');
    },

    /** Lửa rồng / thiêu: loé cam chồng vài vòng. */
    fire: function (x, y) {
        this.flash(x, y, [255, 140, 40], 1.5);
        var self = this;
        this.runAction(cc.sequence(cc.delayTime(0.08), cc.callFunc(function () { self.flash(x, y, [255, 80, 20], 1.0); })));
        ALSound.sfx('fire');
    },

    /** Quân bị chông: đỏ lên, nhảy lùi. */
    hurt: function (s, k) {
        var n = this.pieces[s][k];
        n._sp.stopActionByTag(13);
        var a = cc.sequence(cc.tintTo(0.06, 255, 90, 90), cc.delayTime(0.15), cc.tintTo(0.15, 255, 255, 255));
        a.setTag(13);
        n._sp.runAction(a);
    },

    /** Trùm nổi giận (ENRAGE): mọi quân trùm loé đỏ + rung. */
    enrage: function (s) {
        var row = this.pieces[s];
        for (var k = 0; k < row.length; k++) {
            var p = row[k].getPosition();
            this.flash(p.x, ALData.H - p.y, [255, 70, 40], 1.6);
            row[k]._sp.stopActionByTag(13);
            var a = cc.sequence(cc.tintTo(0.08, 255, 80, 60), cc.delayTime(0.25), cc.tintTo(0.2, 255, 255, 255));
            a.setTag(13);
            row[k]._sp.runAction(a);
        }
        this.shake(10);
    },

    /**
     * Quân vào ô chuồng 1-4: nảy cao rồi đáp nhún; lúc đáp cột sáng màu phe bốc lên từ ô, hai sóng vòng sáng loang trên mặt
     * ô, kim tuyến bung + sao vàng bay lên (anh 31/10 chê kiểu cũ xoay người 360 độ "xấu, làm lại kiểu khác"; vệt sáng art
     * Codex al_fx, "lung linh, thật wow").
     */
    homeFx: function (s, k) {
        var n = this.pieces[s][k], p = n.getPosition(), x = p.x, y = ALData.H - p.y, self = this, i;
        var c = ALData.RGB[ALData.COLORS[s]];
        if (s === 0) {
            this.flash(ALData.CROWN[0], ALData.CROWN[1], [255, 230, 140], 2.0);
            if (n._last) { n._last.removeFromParent(true); n._last = null; }
        }
        n._body.stopActionByTag(21);
        n._bob = true;
        this._pose(n, 2);
        var j = cc.sequence(cc.moveTo(0.16, 0, 46).easing(cc.easeSineOut()), cc.moveTo(0.14, 0, 0).easing(cc.easeSineIn()),
            cc.callFunc(function () {
                n._bob = false;
                self._squash(n, 1.24);
                self._homeWave(x, y, c);
            }));
        j.setTag(21);
        n._body.runAction(j);
        // sao bay thẳng lên từ ô, lệch nhịp
        for (i = 0; i < 5; i++) {
            var st = ALArt.sprite('star'), dx = (i - 2) * 16;
            st.setScale(0.2 + (i % 2) * 0.06);
            st.setPosition(this.P(x + dx, y - 10));
            st.setOpacity(0);
            this.addChild(st, 1950);
            st.runAction(cc.sequence(cc.delayTime(0.3 + (i % 3) * 0.07), cc.fadeIn(0.05),
                cc.spawn(cc.moveBy(0.55, dx * 0.6, 90 + (i % 3) * 22).easing(cc.easeSineOut()),
                    cc.sequence(cc.delayTime(0.3), cc.fadeOut(0.25)), cc.scaleTo(0.55, 0.1)),
                cc.removeSelf()));
        }
        ALSound.sfx('home');
    },

    /** Lúc quân đáp ô chuồng (x, y ảnh): cột sáng màu phe + lõi trắng, hai sóng vòng dẹt trên mặt ô, kim tuyến bung. */
    _homeWave: function (x, y, c) {
        var i, base = this.P(x, y - 4);
        for (i = 0; i < 2; i++) {
            var pl = this._glow('fxg_pillar', base, i ? [255, 255, 255] : c, 1901 + i);
            pl.setAnchorPoint(0.5, 0.06);
            pl.setScale(0.15, 0.4);
            pl.setOpacity(i ? 120 : 255);
            var w0 = i ? 0.42 : 0.75;
            pl.runAction(cc.sequence(cc.scaleTo(0.12, w0, 1.15).easing(cc.easeSineOut()), cc.delayTime(0.22),
                cc.spawn(cc.scaleTo(0.32, 0.05, 1.35), cc.fadeOut(0.32)), cc.removeSelf()));
        }
        for (i = 0; i < 2; i++) {
            var w = this._glow('fxg_ring', base, c, 1900);
            w.setScale(0.12, 0.05);
            w.setOpacity(0);
            w.runAction(cc.sequence(cc.delayTime(i * 0.12), cc.fadeTo(0.03, 255),
                cc.spawn(cc.scaleTo(0.45, 0.62 - i * 0.12, 0.27 - i * 0.05).easing(cc.easeSineOut()), cc.fadeOut(0.45)),
                cc.removeSelf()));
        }
        var gt = this._glow('fxg_glitter', this.P(x, y - 46), [255, 240, 190], 1952);
        gt.setScale(0.2);
        gt.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.4, 0.62).easing(cc.easeSineOut()), cc.rotateBy(0.6, 30),
            cc.sequence(cc.delayTime(0.22), cc.fadeOut(0.38))), cc.removeSelf()));
    }
});
// chữ KICK! / mảng nổ khi đá (bề ngang px ảnh bàn), chữ KICK nhỏ nhún trên quân đá được (mark)
ALBoard.KICK_W = 210;
// cầu khiên: đường kính / max(bề ngang, chiều cao quân)
ALBoard.ORB_K = 1.3;
// chọn một trong nhiều quân: lớp màn tối (quân chọn được nổi trên, dưới hiệu ứng 1900+) + độ đục màn tối
ALBoard.SPOT_Z = 1400;
ALBoard.SPOT_OP = 150;
// cổng dịch chuyển: bề ngang xoáy (px), bề dài sao chổi, giây bị hút xuống / giây bay
ALBoard.VORTEX_W = 136;
ALBoard.COMET_W = 150;
ALBoard.WARP_IN = 0.3;
ALBoard.WARP_FLY = 0.42;
ALBoard.KICK_BURST_W = 240;
ALBoard.KICK_MARK_W = 62;
