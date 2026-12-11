// FILE: src/jsGames/AnimalLudo/ALMenus.js
/**
 * Màn phụ ANIMAL LUDO: ALTitle (tiêu đề), ALResult (thắng / thua + sao + thưởng), ALMenus.help (luật chơi theo trang có hình),
 * ALMenus.backdrop (nền ảnh 1536 x 1024 phủ chiều cao, nối gương hai mép), ALMenus.dicePanel (nâng cấp xúc xắc). Chưa có
 * logo vẽ riêng: tên game in bằng font trên băng lượt của mockup. Bản đồ màn ở ALMap.js.
 */
var ALMenus = (function () {
    /**
     * Nền: ảnh phủ kín chiều cao, nối hai mép cho máy rộng hơn 3:2, phủ tối alpha. Mặc định nối gương 480 px (ảnh đảo: mép là
     * trời / mây). plain = ảnh có bảng sát mép (chuồng thú): kéo giãn dải 6 px ngoài cùng + phủ tối — nối gương thì lộ hai
     * mảnh bảng ngược chữ (anh 30/10: "thừa 2 mảnh 2 bên trái / phải").
     * edge = [px trái, px phải]: thay vì gương cả 480 px, chỉ lật xen kẽ dải mép ngoài cùng đó (chỉ trời / mây) ra tới 480 px
     * như nền bàn (ALBoard) — ảnh có đảo gần mép (bản đồ, bàn) gương 480 px thì lộ đảo / ô màn / chuồng lật thừa hai bên (anh
     * 08/12 "map UI 2 bên bị thừa đảo"). Không truyền = như cũ.
     */
    function backdrop(parent, file, alpha, plain, edge) {
        var W = cc.winSize.width, H = cc.winSize.height;
        var n = new cc.Node(), k = H / 1024;
        n.setScale(k);
        n.setPosition(W / 2 - 768 * k, 0);
        var bg = ALArt.image(file);
        bg.setAnchorPoint(0, 0);
        n.addChild(bg);
        var tex = bg.getTexture();
        if (tex && plain) {
            var EW = 6, SC = 480 / EW;
            var pl = new cc.Sprite(tex, cc.rect(0, 0, EW, 1024));
            pl.setAnchorPoint(1, 0); pl.setScale(SC, 1);
            n.addChild(pl);
            var pr = new cc.Sprite(tex, cc.rect(1536 - EW, 0, EW, 1024));
            pr.setAnchorPoint(0, 0); pr.setScale(SC, 1); pr.setPosition(1536, 0);
            n.addChild(pr);
            var dl = ALArt.block([6, 5, 16], 480, 1024, 120);
            dl.setPosition(-480, 0);
            n.addChild(dl);
            var dr = ALArt.block([6, 5, 16], 480, 1024, 120);
            dr.setPosition(1536, 0);
            n.addChild(dr);
        } else if (tex && edge) {
            for (var e = 0; e < 2; e++) {
                var EG = edge[e], q = 0;
                for (; q * EG < 480; q++) {
                    var w = Math.min(EG, 480 - q * EG), fl = q % 2 === 0;
                    var sx = e ? (fl ? 1536 - w : 1536 - EG) : (fl ? 0 : EG - w);
                    var es = new cc.Sprite(tex, cc.rect(sx, 0, w, 1024));
                    // chồng 1 px lên dải bên trong cho khỏi lộ khe khi nền co lẻ điểm ảnh
                    es.setFlippedX(fl);
                    es.setAnchorPoint(e ? 0 : 1, 0);
                    es.setPosition(e ? 1536 + q * EG - 1 : -q * EG + 1, 0);
                    n.addChild(es);
                }
            }
        } else if (tex) {
            var l = new cc.Sprite(tex, cc.rect(0, 0, 480, 1024));
            l.setFlippedX(true); l.setAnchorPoint(1, 0);
            n.addChild(l);
            var r = new cc.Sprite(tex, cc.rect(1056, 0, 480, 1024));
            r.setFlippedX(true); r.setAnchorPoint(0, 0); r.setPosition(1536, 0);
            n.addChild(r);
        }
        parent.addChild(n, 0);
        if (alpha) parent.addChild(new cc.LayerColor(cc.color(10, 8, 26, alpha), W, H), 1);
        return n;
    }

    function coinsRow(parent, x, y) {
        var p = ALSave.get(), n = new cc.Node();
        var c = ALArt.sprite('rw_coin'); ALArt.fit(c, 30, 30); c.setPosition(0, 0); n.addChild(c);
        var cl = ALArt.label(fmt(p.coins), 22, { ax: 0, color: [255, 236, 170] }); cl.setPosition(20, 0); n.addChild(cl);
        n.setPosition(x, y);
        parent.addChild(n, 5);
        n.refresh = function () { cl.setString(fmt(ALSave.get().coins)); };
        return n;
    }

    /** Nút / chữ nhún mãi (có việc đang chờ: nâng cấp được, rương sao...). */
    function pulse(n, a) {
        var k = n.getScale();
        n._s0 = k;
        n.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.45, k * (a || 1.08)).easing(cc.easeSineInOut()),
            cc.scaleTo(0.45, k).easing(cc.easeSineInOut()))));
    }

    /** Thú nâng cấp / mở khoá được ngay (thú đang dùng trước), null nếu không có. */
    function readyAnimal() {
        var p = ALSave.get(), o = ALData.ORDER;
        if (ALSave.canAfford(p.animal)) return p.animal;
        for (var i = 0; i < o.length; i++) if (ALSave.canAfford(o[i])) return o[i];
        return null;
    }


    function costText(c) {
        return fmt(c.coins) + ' COINS';
    }

    /**
     * Bảng DICE: 5 cấp xúc xắc (ALData.DICE, hiệu ứng cộng dồn, không đổi xác suất ra số). Trái viên xúc xắc đang dùng
     * (ALArt.dice: hình riêng dice_skin_<cấp>), phải 5 dòng cấp: đã có = sáng, cấp kế = vàng + khung + giá, nút UPGRADE.
     * onClose(changed) sau khi bảng đã gỡ.
     */
    function dicePanel(W, H, onClose) {
        var ov = new ALUi.Overlay(W, H, 222), D = ALData.DICE, changed = false, rows = [], i, SX = ALUi.safeSide();
        var t = ALArt.label('DICE UPGRADES', 34, { color: [255, 214, 70] });
        t.setPosition(W / 2, H - 40);
        ov.addChild(t, 2);
        var money = coinsRow(ov, W - 260 - SX, H - 36);
        var cx = Math.max(110 + SX, W / 2 - 250), cy = H * 0.56;
        var big = ALArt.diceSprite(ALSave.get().dice, 120, 120);
        big.setPosition(cx, cy);
        ov.addChild(big, 2);
        var bk = big.getScale();
        big.runAction(cc.repeatForever(cc.sequence(cc.rotateTo(1.2, 7).easing(cc.easeSineInOut()),
            cc.rotateTo(1.2, -7).easing(cc.easeSineInOut()))));
        var bn = ALArt.label('', 22, {});
        bn.setPosition(cx, cy - 90);
        ov.addChild(bn, 2);
        var note = ALArt.label('PERKS STACK. ODDS NEVER CHANGE.', 14, { color: [170, 200, 230], lite: true, body: true });
        note.setPosition(cx, cy - 114);
        note.fitWidth(200);
        ov.addChild(note, 2);
        var x0 = cx + 100, rw = W - x0 - 24 - SX;
        var sel = ALUi.slice3('ui_panel', rw, 56);
        sel.setPosition(x0 + rw / 2, 0);
        ov.addChild(sel, 1);
        for (i = 0; i < D.length; i++) {
            var y = H - 102 - i * 60;
            var ic = ALArt.diceSprite(i + 1, 34, 34);
            ic.setPosition(x0 + 26, y);
            ov.addChild(ic, 2);
            var nm = ALArt.label(D[i].name, 19, { ax: 0 });
            nm.setPosition(x0 + 52, y + 10);
            ov.addChild(nm, 2);
            var pk = ALArt.label(D[i].perk, 14, { ax: 0, lite: true, body: true });
            pk.setPosition(x0 + 52, y - 11);
            pk.fitWidth(rw - 66);
            ov.addChild(pk, 2);
            var st = ALArt.label('', 15, { ax: 1 });
            st.setPosition(x0 + rw - 14, y + 10);
            ov.addChild(st, 2);
            rows.push({ y: y, ic: ic, nm: nm, pk: pk, st: st });
        }
        var refresh = function () {
            var lv = ALSave.get().dice, cur = D[lv - 1], nx = D[lv];
            ALArt.setDice(big, lv, 120, 120);
            bk = big.getScale();
            bn.setString(cur.name);
            bn.setTextColor(cur.tint);
            for (var j = 0; j < rows.length; j++) {
                var r = rows[j], own = j < lv, next = j === lv;
                r.nm.setTextColor(own ? [255, 255, 255] : next ? [255, 214, 70] : [150, 150, 165]);
                r.pk.setTextColor(own ? [190, 230, 255] : next ? [235, 235, 245] : [125, 125, 140]);
                r.ic.setOpacity(own || next ? 255 : 110);
                r.st.setString(own ? (j === lv - 1 ? 'EQUIPPED' : 'OWNED') : costText(D[j].cost));
                r.st.setTextColor(own ? [140, 255, 160] : next ? [255, 230, 140] : [125, 125, 140]);
                r.st.fitWidth(rw * 0.5);
            }
            sel.setVisible(!!nx);
            if (nx) sel.setPositionY(rows[lv].y);
            up.setText(nx ? 'UPGRADE TO ' + nx.name : 'MAX LEVEL');
            up.setEnabled(!!nx && ALSave.canDice());
            money.refresh();
        };
        var up = ALUi.button('UPGRADE', 300, 58, function () {
            if (!ALSave.diceUp()) return;
            changed = true;
            var d = D[ALSave.get().dice - 1];
            ALSound.sfx('upgrade');
            refresh();
            big.runAction(cc.sequence(cc.scaleTo(0.12, bk * 1.25), cc.scaleTo(0.2, bk)));
            ALUi.toast(ov, d.name + '!', cx, cy + 90, 30, d.tint, 10);
        }, { size: 22 });
        ov.add(up, x0 + rw / 2, 38);
        refresh();
        var close = function () { ov.close(); if (onClose) onClose(changed); };
        ov._onBack = close;
        var x = ALUi.spriteButton('btn_back', close);
        x.setScale(0.6); x._sw = 0.6; x._back = true;
        ov.add(x, 44 + SX, H - 36);
        return ov;
    }

    function fmt(v) {
        var s = String(Math.floor(v)), out = '';
        while (s.length > 3) { out = ',' + s.substr(s.length - 3) + out; s = s.substr(0, s.length - 3); }
        return s + out;
    }

    /**
     * Hướng dẫn chơi theo trang (anh 30/10: "GUI hướng dẫn toàn text, ko thể chấp nhận được"; lần 2: "xấu quá, ảnh nhìn rõ vết
     * cắt nham nhở"): cả trang trong bảng khung vàng (ALUi.panel); trái là ô hình có viền đệm đè lên mép hình (cửa sổ bàn đảo 1
     * bg_board.jpg theo toạ độ ALData.BOARDS[36], quân al_anim nhảy theo khung, xúc xắc dk_, ô, thẻ, sao), phải tiêu đề + 2-3
     * dòng ngắn. BACK / NEXT + chấm trang trong bảng; trang cuối GOT IT; mũi tên góc trái = bỏ qua. onClose khi đóng.
     */
    function help(W, H, onClose) {
        var ov = new ALUi.Overlay(W, H, 225), page = 0, pg = null, dots = [], i;
        var pw = Math.min(W - 24 - 2 * ALUi.safeSide(), 860), ph = H - 16, cy = H / 2, top = cy + ph / 2, bot = cy - ph / 2;
        var pn = ALUi.panel(pw, ph);
        pn.setPosition(W / 2, cy);
        ov.addChild(pn, 1);
        var t = ALArt.label('HOW TO PLAY', 28, { color: [255, 214, 70] });
        t.setPosition(W / 2, top - 32);
        ov.addChild(t, 2);
        // ô hình (iw x ih, tâm ix / icy) + cột chữ bên phải
        var iw = Math.round(pw * 0.47), ih = Math.round(ph - 142), ix = W / 2 - pw / 2 + 30 + iw / 2, icy = cy + 6;
        var tx = ix + iw / 2 + 26, tw = W / 2 + pw / 2 - 30 - tx;
        var back0 = ALUi.panel(iw + 14, ih + 14, 0.55);
        back0.setPosition(ix, icy);
        ov.addChild(back0, 2);
        var mat = ALUi.panel(iw + 14, ih + 14, 0.55, true);
        mat.setPosition(ix, icy);
        ov.addChild(mat, 5);
        var lv = Math.max(1, Math.min(ALData.DICE.length, ALSave.get().dice || 1));
        var BD = ALData.BOARDS[36], CW = BD.CW || 80, CH = BD.CH || 80, FIT = BD.fit(0);

        // ---- dựng hình
        /** Cửa sổ bàn đảo 1 tâm (cx, wy) ảnh, k = đơn vị màn mỗi px ảnh, phủ kín ô hình; .pt(x, y) = điểm ảnh -> toạ độ trong ô. */
        function win(cx, wy, k) {
            var n = new cc.Node(), tex = ALArt.image('bg_board.jpg').getTexture(), rw = iw / k, rh = ih / k;
            cx = Math.max(rw / 2, Math.min(1536 - rw / 2, cx));
            wy = Math.max(rh / 2, Math.min(1024 - rh / 2, wy));
            if (tex) {
                var sp = new cc.Sprite(tex, cc.rect(Math.round(cx - rw / 2), Math.round(wy - rh / 2), Math.round(rw), Math.round(rh)));
                sp.setScale(k);
                n.addChild(sp, 0);
            }
            n.pt = function (x, y) { return cc.p((x - cx) * k, (wy - y) * k); };
            n.k = k;
            return n;
        }
        /** Đúng một ô của bàn (tâm ảnh x, y, CW x CH) rộng size; kind = biểu tượng ô đặc biệt vẽ đè như trong ván (ALBoard). */
        function cellTile(x, y, size, kind) {
            var n = new cc.Node(), tex = ALArt.image('bg_board.jpg').getTexture(), k = size / CW;
            if (tex) {
                var sp = new cc.Sprite(tex, cc.rect(x - CW / 2, y - CH / 2, CW, CH));
                sp.setScale(k);
                n.addChild(sp, 0);
            }
            if (kind) {
                var ic = ALArt.sprite(kind);
                ALArt.fit(ic, FIT[0] * k, FIT[1] * k);
                n.addChild(ic, 1);
            }
            n.h = CH * k;
            return n;
        }
        /** Mũi tên từ điểm ảnh a tới b (sel_arrow gốc chỉ xuống). */
        function aim(a, b) { return Math.atan2(a[0] - b[0], b[1] - a[1]) * 180 / Math.PI; }
        function frames(a, l) {
            var out = [];
            for (var q = 0; q < 4; q++) {
                var f = ALArt.frame('pa_' + a + '_' + l + '_' + q);
                if (!f) return null;
                out.push(f);
            }
            return out;
        }
        /** Quân thú a cấp l cao h, neo chân; atlas cũ thì hình pc_. */
        function piece(a, l, h, q) {
            var fr = frames(a, l), sp = fr ? new cc.Sprite(fr[q || 0]) : ALArt.sprite(ALArt.pieceName(a, l, 'red'));
            var r = fr ? fr[0].getRect() : sp.getContentSize();
            sp.setAnchorPoint(0.5, 0.1);
            sp.setScale(h / Math.max(1, r.height));
            sp._fr = fr;
            return sp;
        }
        /** Quân nhún nhảy tại chỗ theo 4 khung, lặp. */
        function bob(sp, hh, wait) {
            var f = sp._fr;
            if (!f) return;
            var pose = function (q) { return cc.callFunc(function () { sp.setSpriteFrame(f[q]); }); };
            sp.runAction(cc.repeatForever(cc.sequence(cc.delayTime(wait || 0.7), pose(1), cc.delayTime(0.12), pose(2),
                cc.moveBy(0.2, 0, hh).easing(cc.easeSineOut()), pose(3), cc.moveBy(0.2, 0, -hh).easing(cc.easeSineIn()),
                cc.delayTime(0.1), pose(0))));
        }
        function die(v, size, l) {
            var f = ALArt.roll(l || lv, v), sp = f ? new cc.Sprite(f) : ALArt.sprite('die_' + v);
            ALArt.fit(sp, size, size);
            return sp;
        }
        function icon(name, size) { var sp = ALArt.sprite(name); ALArt.fit(sp, size, size); return sp; }
        /** Mũi tên sel_arrow (gốc chỉ xuống; rot cùng chiều kim đồng hồ: 90 = trái, 180 = lên, -90 = phải). */
        function arrow(rot, k) { var a = ALArt.sprite('sel_arrow'); a.setRotation(rot); a.setScale(k || 1); return a; }
        function cap(n, text, x, y, rgb) {
            var lb = ALArt.label(text, 14, { color: rgb || [255, 240, 200], lite: true });
            lb.setPosition(x, y);
            n.addChild(lb, 5);
            return lb;
        }
        function put(n, node, p, z) { node.setPosition(p); n.addChild(node, z || 2); return node; }
        function throb(sp, wait) {
            var k0 = sp.getScale();
            sp.runAction(cc.sequence(cc.delayTime(wait), cc.callFunc(function () {
                sp.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.5, k0 * 1.08), cc.scaleTo(0.5, k0))));
            })));
        }
        var L = BD.LOOP, LN = BD.LANE.red, DN = BD.DEN.red, CR = BD.CROWN;
        var DC = [(DN[0][0] + DN[3][0]) / 2, (DN[0][1] + DN[3][1]) / 2];      // tâm lòng chuồng đỏ

        var PAGES = [
            {   // 1. ra quân: chuồng đỏ góc dưới trái -> ô xuất đỏ
                head: 'BRING A PIECE OUT',
                body: ['ROLL A 6 TO MOVE A PIECE FROM YOUR DEN TO THE START TILE.', 'EVERY 6 GIVES YOU ONE MORE ROLL.'],
                art: function (n) {
                    // cửa sổ ôm ô xuất đỏ + chuồng đỏ (góc dưới trái)
                    var k1 = Math.min(iw / (Math.abs(DC[0] - L[0][0]) + 300), ih / (Math.abs(DC[1] - L[0][1]) + 230));
                    var c = win((DC[0] + L[0][0]) / 2 + 20, (DC[1] + L[0][1]) / 2 + 10, k1), h = 112 * c.k;
                    n.addChild(c, 0);
                    put(c, piece('tiger', 1, h), c.pt(DN[1][0], DN[1][1]));
                    put(c, piece('tiger', 1, h), c.pt(DN[2][0], DN[2][1]), 3);
                    var go = put(c, piece('tiger', 1, h), c.pt(L[0][0], L[0][1] + 18), 3);
                    bob(go, 22 * c.k);
                    put(c, arrow(aim(DC, L[0]), 1.2), c.pt((DC[0] * 0.55 + L[0][0] * 0.45), (DC[1] * 0.55 + L[0][1] * 0.45) - 30), 4);
                    var d = put(n, die(6, 74), cc.p(iw * 0.3, ih * 0.22), 4);
                    d.runAction(cc.repeatForever(cc.sequence(cc.rotateTo(0.5, -7), cc.rotateTo(0.5, 7))));
                    cap(n, 'ROLL 6', iw * 0.3, ih * 0.22 - 50, [255, 214, 70]);
                }
            },
            {   // 2. đi + đá: hàng dưới nhánh đỏ, hổ đi 3 ô đá đại bàng
                head: 'MOVE & KICK',
                body: ['TAP THE GLOWING PIECE TO MOVE IT BY YOUR ROLL.', 'LAND ON A RIVAL TO KICK IT BACK TO ITS DEN!'],
                art: function (n) {
                    var X = [L[0][0], L[1][0], L[2][0], L[3][0]], XK = X[3], Y = L[0][1] + 18;
                    var c = win((X[0] + X[3]) / 2, L[0][1] - CH * 0.4, iw / (X[3] - X[0] + CW * 1.6));
                    n.addChild(c, 0);
                    var ring = put(c, ALArt.sprite('ring_fill'), c.pt(XK, Y - 6), 1);
                    ring.setColor(cc.color(255, 110, 80));
                    ring.setScale(0.9 * c.k, 0.45 * c.k);
                    var foe = put(c, piece('eagle', 1, 96 * c.k), c.pt(XK, Y), 2);
                    var me = put(c, piece('tiger', 1, 96 * c.k), c.pt(X[0], Y), 3);
                    // cú đá như trong trận (anh 31/10 "trang 2 effect kick chưa mới, chưa đã"): loé + mảng nổ comic fx_burst xoay bung +
                    // chữ KICK! đập từ to xuống nảy; dựng sẵn một lần, mỗi vòng chỉ bật + chạy lại
                    var KP = c.pt(XK, Y - 70), fl = put(c, ALArt.sprite('fxg_flash'), KP, 5), bu = put(c, ALArt.sprite('fx_burst'), KP, 6);
                    var kf = put(c, ALArt.sprite('fx_kick'), cc.p(KP.x, KP.y + 6), 7);
                    var bk = 150 / bu.getContentSize().width, kk = 112 / kf.getContentSize().width;
                    ALArt.additive(fl);
                    fl.setColor(cc.color(255, 230, 150));
                    kf.setRotation(-8);
                    fl.setVisible(false); bu.setVisible(false); kf.setVisible(false);
                    var boom = function () {
                        fl.setVisible(true); fl.setOpacity(255); fl.setScale(0.15);
                        fl.runAction(cc.spawn(cc.scaleTo(0.18, 0.8).easing(cc.easeSineOut()), cc.fadeOut(0.32)));
                        bu.setVisible(true); bu.setOpacity(255); bu.setScale(bk * 0.2); bu.setRotation(-24);
                        bu.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.16, bk * 1.1).easing(cc.easeBackOut()), cc.rotateBy(0.16, 20)), cc.scaleTo(0.1, bk),
                            cc.delayTime(0.5), cc.fadeOut(0.2)));
                        kf.setVisible(true); kf.setOpacity(0); kf.setScale(kk * 2.2);
                        kf.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.14, kk * 0.9).easing(cc.easeSineIn()), cc.fadeIn(0.06)), cc.scaleTo(0.1, kk * 1.1),
                            cc.scaleTo(0.08, kk), cc.delayTime(0.45), cc.fadeOut(0.2)));
                    };
                    var d = put(n, die(3, 66), cc.p(iw * 0.3, ih * 0.3), 4);
                    var fr = me._fr, acts = [cc.delayTime(0.5)];
                    var pose = function (q) { return cc.callFunc(function () { if (fr) me.setSpriteFrame(fr[q]); }); };
                    for (var s = 1; s < X.length; s++) {
                        acts.push(pose(1), cc.delayTime(0.06), pose(2),
                            cc.jumpTo(0.24, c.pt(X[s], Y), 30 * c.k, 1), pose(3), cc.delayTime(0.06));
                    }
                    acts.push(cc.callFunc(function () {
                        boom();
                        foe.runAction(cc.spawn(cc.moveBy(0.45, 120 * c.k, 150 * c.k), cc.rotateBy(0.45, 360), cc.fadeOut(0.45)));
                    }), pose(0), cc.delayTime(1.0), cc.callFunc(function () {
                        fl.stopAllActions(); bu.stopAllActions(); kf.stopAllActions();
                        fl.setVisible(false); bu.setVisible(false); kf.setVisible(false);
                        foe.stopAllActions();
                        foe.setRotation(0);
                        foe.setOpacity(255);
                        foe.setPosition(c.pt(XK, Y));
                        me.setPosition(c.pt(X[0], Y));
                    }));
                    me.runAction(cc.repeatForever(cc.sequence(acts)));
                    d.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.4, d.getScale() * 1.08), cc.scaleTo(0.4, d.getScale()))));
                }
            },
            {   // 3. về chuồng: làn đỏ 1..4 -> sân vương miện
                head: 'RACE HOME',
                body: ['GO ONE LAP AROUND THE ISLAND, THEN UP YOUR RED LANE.', 'THE LANE NEEDS THE EXACT NUMBER.',
                       'BRING ALL YOUR PIECES HOME FIRST TO WIN!'],
                art: function (n) {
                    var c = win((LN[0][0] + CR[0]) / 2 + CW * 0.3, CR[1] - CH * 0.2, iw / (CR[0] - LN[0][0] + CW * 2.6));
                    n.addChild(c, 0);
                    var cr = put(c, ALArt.sprite('ring_fill'), c.pt(CR[0], CR[1]), 1);
                    ALArt.additive(cr);
                    cr.setScale(1.5 * c.k);
                    cr.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.6, 60), cc.fadeTo(0.6, 230))));
                    var me = put(c, piece('tiger', 2, 108 * c.k), c.pt(LN[1][0], LN[1][1] + 18), 3);
                    bob(me, 20 * c.k, 0.5);
                    put(c, arrow(-90, 1.1), c.pt((LN[2][0] + LN[3][0]) / 2, LN[2][1] - CH * 0.75), 4);
                    var hp = c.pt(CR[0] - CW, CR[1] + CH);          // góc sân vàng dưới trái (ngay dưới bậc 4)
                    cap(n, 'HOME', hp.x, hp.y, [255, 240, 160]);
                }
            },
            {   // 4. ô đặc biệt: đúng ô vuông trên bàn + biểu tượng như trong ván
                head: 'SPECIAL TILES',
                body: ['STOP ON A SPECIAL TILE FOR A BONUS - OR A TRAP.', 'TAP ANY TILE ON THE BOARD TO SEE WHAT IT DOES.'],
                art: function (n) {
                    // 2 hàng: 3 ô bẫy / thưởng trên đường + 2 ô huy hiệu đầu nhánh
                    var gap = iw / 3, sz = Math.min(92, gap - 34, ih / 2 - 64);
                    var TA = BD.TILE_ART;
                    var items = [[L[5], TA.safe, 'SAFE'], [L[3], TA.portal, 'PORTAL'], [L[7], TA.trap, 'BACK 3'],
                                 [L[35], TA.dash || '', '+3 DASH'], [L[17], '', 'CHEST']];
                    for (var q = 0; q < items.length; q++) {
                        var it = items[q], row = q < 3 ? 0 : 1, x = row ? (q - 3.5) * gap : (q - 1) * gap;
                        var y = row ? -ih * 0.24 + 8 : ih * 0.22 + 8;
                        var sp = put(n, cellTile(it[0][0], it[0][1], sz, it[1]), cc.p(x, y), 2);
                        cap(n, it[2], x, y - sz / 2 - 16);
                        throb(sp, q * 0.15);
                    }
                }
            },
            {   // 5. combo + thẻ
                head: 'COMBO & CARDS',
                body: ['KICKS AND SPECIAL TILES FILL THE COMBO BAR.', 'FULL BAR = GOLDEN DICE: PICK ANY NUMBER!',
                       'CARDS: SHIELD BLOCKS A KICK, DASH ADDS +3.'],
                art: function (n) {
                    var bar = put(n, ALArt.sprite('combo_bar'), cc.p(-iw * 0.14, ih * 0.22), 2);
                    for (var q = 0; q < ALData.COMBO_MAX; q++) {
                        var sg = ALArt.sprite('combo_seg');
                        sg.setPosition(bar.getPositionX() - 69.5 + q * 28.67, bar.getPositionY() - 12.5);
                        n.addChild(sg, 3);
                    }
                    put(n, arrow(-90, 1.2), cc.p(iw * 0.13, ih * 0.2), 3);
                    var g = put(n, die(6, 84, ALData.DICE.length), cc.p(iw * 0.33, ih * 0.2), 3);
                    g.runAction(cc.repeatForever(cc.sequence(cc.rotateTo(0.5, -7), cc.rotateTo(0.5, 7))));
                    put(n, icon('card_shield', 96), cc.p(-iw * 0.14, -ih * 0.2), 2);
                    put(n, icon('card_dash', 96), cc.p(iw * 0.12, -ih * 0.2), 2);
                }
            },
            {   // 6. boss + sao
                head: 'BEAT THE BOSSES',
                body: ['BOSSES USE SKILLS: TAP A BOSS CARD TO READ IT.', 'EVERY ISLAND ENDS WITH AN ISLAND BOSS.',
                       'GET KICKED LESS TO EARN MORE STARS.'],
                art: function (n) {
                    var a = put(n, icon('boss_eagle', 150), cc.p(-iw * 0.22, 14), 2);
                    a.setRotation(-6);
                    var b = put(n, icon(ALArt.has('boss_wolf') ? 'boss_wolf' : 'boss_turtle', 160), cc.p(iw * 0.06, 20), 3);
                    b.setRotation(5);
                    for (var q = 0; q < 3; q++) {
                        var st = put(n, icon('star', 40), cc.p(iw * 0.32, ih * 0.26 - q * 52), 4);
                        st.setColor(cc.color(255, 214, 70));
                    }
                }
            },
            {   // 7. chuồng thú
                head: 'GROW YOUR TEAM',
                body: ['WIN COINS AND SHARDS TO UPGRADE BEASTS IN THE LAIR.', 'LV3 UNLOCKS AN ACTIVE SKILL.'],
                art: function (n) {
                    var a = put(n, piece('tiger', 1, 96), cc.p(-iw * 0.3, -ih * 0.22), 2);
                    bob(a, 14, 0.9);
                    put(n, arrow(-90, 1.4), cc.p(-iw * 0.08, -ih * 0.02), 3);
                    var b = put(n, piece('tiger', 3, 128), cc.p(iw * 0.15, -ih * 0.24), 2);
                    bob(b, 18, 1.1);
                    put(n, icon(ALArt.has('sk_pounce') ? 'sk_pounce' : 'skill_pounce', 70), cc.p(iw * 0.42, ih * 0.02), 3);
                    cap(n, 'LV1', -iw * 0.3, -ih * 0.36);
                    cap(n, 'LV3 SKILL', iw * 0.2, -ih * 0.36, [255, 214, 70]);
                }
            }
        ];

        // ---- điều khiển trang (trong bảng, dưới ô hình)
        var ny = bot + 36;
        var back = ALUi.button('BACK', 150, 46, function () { show(page - 1); }, { art: 'plate', size: 17 });
        ov.add(back, W / 2 - 200, ny);
        var next = ALUi.button('NEXT', 170, 50, function () {
            if (page >= PAGES.length - 1) close();
            else show(page + 1);
        }, { size: 20 });
        ov.add(next, W / 2 + 200, ny);
        for (i = 0; i < PAGES.length; i++) {
            var dt = ALArt.sprite('ring_fill');
            dt.setScale(0.15);
            dt.setPosition(W / 2 + (i - (PAGES.length - 1) / 2) * 16, ny);
            ov.addChild(dt, 4);
            dots.push(dt);
        }
        function show(i2) {
            page = Math.max(0, Math.min(PAGES.length - 1, i2));
            if (pg) { pg.stopAllActions(); pg.removeFromParent(true); }
            pg = new cc.Node();
            pg.setCascadeOpacityEnabled(true);
            ov.addChild(pg, 3);
            var P = PAGES[page], art = new cc.Node();
            art.setPosition(ix, icy);
            pg.addChild(art, 1);
            P.art(art);
            var y = icy + ih / 2 - 24;
            var hd = ALArt.label(P.head, 28, { ax: 0, color: [255, 214, 70] });
            hd.setPosition(tx, y);
            hd.fitWidth(tw);
            pg.addChild(hd, 2);
            y -= 46;
            for (var q = 0; q < P.body.length; q++) {
                var ls = ALUi.wrap(ALArt.sentence(P.body[q]), 34);
                for (var j = 0; j < ls.length; j++) {
                    var lb = ALArt.label(ls[j], 19, { ax: 0, color: [240, 240, 250], lite: true, body: true });
                    lb.setPosition(tx, y);
                    lb.fitWidth(tw);
                    pg.addChild(lb, 2);
                    y -= 26;
                }
                y -= 12;
            }
            pg.setOpacity(0);
            pg.runAction(cc.fadeIn(0.15));
            back.setVisible(page > 0);
            next.setText(page >= PAGES.length - 1 ? 'GOT IT' : 'NEXT');
            for (var d = 0; d < dots.length; d++) {
                dots[d].setColor(d === page ? cc.color(255, 214, 70) : cc.color(110, 110, 130));
                dots[d].setScale(d === page ? 0.19 : 0.14);
            }
        }
        var closed = false;
        var close = function () { if (closed) return; closed = true; if (onClose) onClose(); ov.close(); };
        var x = ALUi.spriteButton('btn_back', close);
        x.setScale(0.55); x._sw = 0.55; x._back = true;
        ov.add(x, W / 2 - pw / 2 + 52, top - 32);
        ov._onBack = close;
        show(0);
        return ov;
    }

    /**
     * Bảng một boss (chạm thẻ ở bảng màn / HUD): thẻ to bên trái, bên phải tên, chiêu, giải thích cắt dòng, hồi chiêu, nội tại
     * (bay qua quân, trùm: giáp + nổi giận), o.status (trong ván: còn mấy lượt). Chạm đâu cũng đóng. o = { stage, rgb, status,
     * z, onClose }. Trả lớp phủ (._onBack đóng).
     */
    function bossInfo(parent, b, o) {
        o = o || {};
        var W = cc.winSize.width, H = cc.winSize.height, ov = new ALUi.Overlay(W, H, 225), i;
        var cy = H * 0.54, cx = W / 2 - 170, x0 = W / 2 - 50, rw = Math.min(400, W - x0 - 36), y = cy + 78;
        var c = ALArt.sprite(b.card);
        ALArt.fit(c, 190, 216);
        c.setPosition(cx, cy);
        ov.addChild(c, 2);
        var add = function (text, size, rgb, lite) {
            var lb = ALArt.label(text, size, { ax: 0, color: rgb, lite: !!lite, body: !!lite });
            lb.setPosition(x0, y);
            lb.fitWidth(rw);
            ov.addChild(lb, 2);
            return lb;
        };
        if (b.king) { add('ISLAND BOSS', 17, [255, 90, 60]); y -= 28; }
        add(b.name, 32, o.rgb || [255, 214, 70]);
        y -= 38;
        add('SKILL: ' + b.skill.name, 21, [255, 170, 90]);
        y -= 32;
        var lines = ALUi.wrap(ALArt.sentence(b.skill.desc + '.'), 36);
        for (i = 0; i < lines.length; i++) { add(lines[i], 18, [240, 240, 250], true); y -= 25; }
        y -= 6;
        add('RECHARGES EVERY ' + b.skill.cd + ' TURNS', 15, [170, 200, 230], true);
        y -= 24;
        var tr = [];
        if (b.fly) tr.push('FLIES OVER OTHER PIECES');
        if (b.king) {
            tr.push('ROYAL ARMOR: ' + (ALData.kingArmor(o.stage || 1) > 1 ? 'STARTS WITH ' + ALData.kingArmor(o.stage || 1) + ' SHIELDS' : 'STARTS SHIELDED'));
            tr.push('ENRAGE: SKILL RECHARGES WHEN KICKED');
        }
        for (i = 0; i < tr.length; i++) { add(tr[i], 15, [190, 230, 255], true); y -= 22; }
        if (o.status) { y -= 4; add(o.status, 18, [255, 230, 120]); }
        var hint = ALArt.label('TAP ANYWHERE TO CLOSE', 15, { color: [170, 170, 190], lite: true, body: true });
        hint.setPosition(W / 2, 30);
        ov.addChild(hint, 2);
        ov.setOpacity(0);
        ov.runAction(cc.fadeIn(0.12));
        c.setScale(c.getScale() * 0.8);
        c.runAction(cc.scaleTo(0.16, c.getScale() / 0.8).easing(cc.easeBackOut()));
        var close = function () { if (ov._closed) return; ov.close(); if (o.onClose) o.onClose(); };
        ov.onTap = close;
        ov._onBack = close;
        parent.addChild(ov, o.z || 40);
        ALSound.sfx('click');
        return ov;
    }

    return { backdrop: backdrop, coinsRow: coinsRow, fmt: fmt, help: help, pulse: pulse, readyAnimal: readyAnimal,
             dicePanel: dicePanel, bossInfo: bossInfo };
})();

/** Màn tiêu đề. ctl = scene. */
/**
 * Gói được hiện nút CHEAT ở sảnh (anh 31/10 "lobby thêm btn cheat mở gui cheat: cheat gold, cheat mở khóa thú, cheat mở hết map"),
 * như DC_CHEAT_PKGS của Dragon Castle: chuỗi gói lấy từ NativeUtils.getPackageNameJS nướng cứng trong JS, bản app khác dùng chung
 * phần game CDN không bao giờ thấy.
 */
var AL_CHEAT_PKGS = ['com.app.test', 'com.app.test.portrait'];

var ALTitle = cc.Layer.extend({
    ctor: function (ctl) {
        this._super();
        this.ctl = ctl;
        var W = cc.winSize.width, H = cc.winSize.height, p = ALSave.get(), self = this;
        // màn home mẫu A anh chọn 31/10 (bàn ở xa phía sau, cụm thú - VS - boss gom giữa): nền lobby_bg (Codex xoá giao diện
        // khỏi mẫu, giữ bục tròn trái) phủ kín màn, cắt đều hai phía; cụm giữa theo toạ độ đo trên ảnh nền (ALTitle.AT); logo /
        // nút quay lại / xu bám mép màn.
        // máy dài (20:9) phủ theo bề ngang thì nền phóng quá to (bục / bệ tụt xuống đáy, tên game đè bàn ở xa): trần ALTitle.WIDE
        // lần khổ theo chiều cao, hai bên thừa lấy dải mép ảnh lật gương bù
        var bg = ALArt.image('lobby_bg.jpg'), s = Math.max(H / 1024, Math.min(W / 1536, H / 1024 * ALTitle.WIDE));
        bg.setScale(s);
        bg.setPosition(W / 2, H / 2);
        this.addChild(bg, 0);
        var ext = Math.ceil((W / s - 1536) / 2) + 2, tex = bg.getTexture();
        if (ext > 2 && tex) {
            for (var e = 0; e < 2; e++) {
                var m = new cc.Sprite(tex, cc.rect(e ? 1536 - ext : 0, 0, ext, 1024));
                m.setFlippedX(true);
                m.setScale(s);
                m.setAnchorPoint(e ? 0 : 1, 0.5);
                m.setPosition(W / 2 + (e ? 1 : -1) * (768 * s - 1), H / 2);
                this.addChild(m, 0);
            }
        }
        var at = function (q) { return cc.p(W / 2 + (q[0] - 768) * s, H / 2 - (q[1] - 512) * s); };
        var T = ALTitle.AT;
        var ov = this.ov = new ALUi.Overlay(W, H, 0);
        this.addChild(ov, 5);
        // logo mẫu A anh chọn 31/10 (hổ đội vương miện trên chữ LUDO BEAST + bảng CROWN CLASH, al_logo) giữa mép trên.
        // u: cỡ UI theo nền (máy 4:3 nền co thì nút / chữ co theo, máy dài giữ ~1)
        var u = Math.max(0.8, Math.min(1.05, s / ALTitle.S0));
        var logo = ALArt.image('al_logo.png');
        ALArt.fit(logo, 999, ALTitle.LOGO_H * u);
        logo.setPosition(W / 2, H - 6 - logo.getContentSize().height * logo.getScale() / 2);
        this.addChild(logo, 4);
        // bố cục mẫu A anh chọn 31/10 (anh: "ở giữa trống xấu quá"; Codex fx36/lobby_layouts.png ô A): thú trên bục tròn trái, VS
        // sáng giữa, 3 boss màn kế bên phải + bảng NEXT RIVALS, PLAY to dưới boss, HOW TO PLAY / SOUND dưới PLAY. Toạ độ trên ảnh
        // nền (ALTitle.AT) nên cả cụm co giãn cùng nền; nút quay lại / xu / CHEAT bám góc màn
        var a = p.animal, lv = p.lv[a] || 1, fr = ALArt.anim(a, lv);
        var hero = fr ? new cc.Sprite(fr[0]) : ALArt.sprite(ALArt.pieceName(a, lv, 'red'));
        hero.setAnchorPoint(0.5, 0.1);
        ALArt.fit(hero, T.heroW * s, T.heroH * s);
        hero.setPosition(at(T.hero));
        this.addChild(hero, 3);
        var k0 = hero.getScale();
        hero.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.9, k0 * 1.0, k0 * 1.04).easing(cc.easeSineInOut()),
            cc.scaleTo(0.9, k0, k0).easing(cc.easeSineInOut()))));
        var np = at(T.name), plate = ALUi.slice3('lb_plate', 176 * u, 38 * u);
        plate.setPosition(np);
        this.addChild(plate, 3);
        var hl = ALArt.label(ALData.ANIMALS[a].name + '  LV' + lv, 18 * u, { color: [255, 236, 190] });
        hl.setPosition(np);
        hl.fitWidth(150 * u);
        this.addChild(hl, 4);
        var rdy = !!ALMenus.readyAnimal() || ALSave.canDice();
        var sp = at(T.stable);
        // cả khu thú (thú + bục + bảng tên + nút) chạm được để vào BEAST LAIR (anh 31/10 "click vào đâu trong khu đó cũng vào gui
        // chứ ko chỉ là btn beast lair"): vùng chạm vô hình thêm TRƯỚC nút (Overlay thử nút thêm sau trước); thú nhún khi chạm
        var zone = new cc.Node(), zt = at([T.hero[0], T.hero[1] - T.heroH]);
        zone._w = T.heroW * s * 1.25; zone._h = zt.y - sp.y + 40;
        zone._cb = function () {
            hero.runAction(cc.sequence(cc.scaleTo(0.08, hero.getScaleX() * 1.06, hero.getScaleY() * 0.94), cc.scaleTo(0.08, hero.getScaleX(), hero.getScaleY())));
            ctl.toStable();
        };
        ov.add(zone, sp.x, (zt.y + sp.y) / 2 - 10);
        var sb = ov.add(ALUi.button('BEAST LAIR', 196 * u, 50 * u, function () { ctl.toStable(); },
            { art: 'blue', size: 18 * u, color: rdy ? [255, 230, 120] : null }), sp.x, sp.y);
        if (rdy) ALMenus.pulse(sb, 1.06);
        // VS sáng giữa thú và boss, phập phồng
        var vs = ALArt.sprite('lb_vs');
        ALArt.fit(vs, 999, T.vsH * s);
        vs.setPosition(at(T.vs));
        this.addChild(vs, 3);
        var kv = vs.getScale();
        vs.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.7, kv * 1.07).easing(cc.easeSineInOut()),
            cc.scaleTo(0.7, kv).easing(cc.easeSineInOut()))));
        // phải: 3 boss màn kế (thẻ cùng cỡ, tâm theo AT), bảng NEXT RIVALS trên đầu; máy hẹp (4:3) cắt mép ảnh: cụm dời vào
        var bs = ALData.bossesFor(p.stage), cards = [bs[1].card, bs[3].card, bs[2].card], cs = [], dx = 0;
        for (var i = 0; i < 3; i++) {
            var c = ALArt.sprite(cards[i]);
            ALArt.fit(c, 999, T.cardH * s);
            c.setPosition(at([T.cardX[i], T.cardY]));
            this.addChild(c, 3);
            cs.push(c);
        }
        var r2 = cs[2].getPositionX() + cs[2].getContentSize().width * cs[2].getScale() / 2, SX = ALUi.safeSide();
        if (r2 > W - 8 - SX) dx = W - 8 - SX - r2;
        for (i = 0; i < 3; i++) cs[i].setPositionX(cs[i].getPositionX() + dx);
        var rp = at(T.rivals), rpl = ALUi.slice3('lb_plate', 196 * u, 40 * u);
        rp.x += dx;
        rpl.setPosition(rp);
        this.addChild(rpl, 4);
        var nx = ALArt.label('NEXT RIVALS', 19 * u, { color: [255, 236, 190] });
        nx.setPosition(rp);
        this.addChild(nx, 5);
        // PLAY to dưới boss; HOW TO PLAY / SOUND (nút xanh có huy hiệu) dưới PLAY; trên: quay lại + xu
        ov.add(ALUi.button('PLAY  -  STAGE ' + ALData.stageName(p.stage), 340 * u, 76 * u, function () { ctl.toMap(); }, { size: 27 * u }),
            at(T.play).x, at(T.play).y);
        var hp = at(T.help);
        ov.add(ALUi.button('HOW TO PLAY', 170 * u, 46 * u, function () { self._help(); }, { art: 'blue', size: 15 * u, badge: 'lb_help' }), hp.x, hp.y);
        // 11/12 (anh): app một game iOS (GameUtils.canLeaveGame false) -> không tạo nút quay lại (rời game vô nghĩa)
        var canLeave = !(typeof GameUtils !== 'undefined' && typeof GameUtils.canLeaveGame === 'function' && !GameUtils.canLeaveGame());
        if (canLeave) {
            var back = ALUi.spriteButton('btn_back', function () { ctl.exitGame(); });
            back.setScale(0.6); back._sw = 0.6; back._back = true;
            ov.add(back, 44 + SX, H - 36);
        }
        ALMenus.coinsRow(this, W - 120 - SX, H - 36);
        var son = p.sfx && p.music, snd = ALUi.button(son ? 'SOUND ON' : 'SOUND OFF', 170 * u, 46 * u, function () {
            var on = !(p.sfx && p.music);
            p.sfx = on; p.music = on; ALSave.flush();
            snd.setText(on ? 'SOUND ON' : 'SOUND OFF');
            snd.setBadge(on ? 'lb_snd_on' : 'lb_snd_off');
            ALSound.applySettings();
            if (on) ALSound.music('title', true);
        }, { art: 'blue', size: 15 * u, badge: son ? 'lb_snd_on' : 'lb_snd_off' });
        var sq = at(T.snd);
        ov.add(snd, sq.x, sq.y);
        if (ALTitle.cheatOn()) {
            ov.add(ALUi.button('CHEAT', 112, 38, function () { self._cheat(); }, { art: 'plate', size: 15, color: [255, 130, 120] }), 146 + SX, H - 36);
        }
        ALSound.music('title');
    },

    /** Bảng cheat (gói test): mỗi nút ghi hồ sơ ngay + báo DONE; CLOSE dựng lại sảnh cho xu / thú / màn cập nhật. */
    _cheat: function () {
        var W = cc.winSize.width, H = cc.winSize.height, ctl = this.ctl, o = new ALUi.Overlay(W, H, 170), y = H / 2 + 120, i;
        var pl = ALUi.panel(440, 360, 0.8);
        pl.setPosition(W / 2, H / 2);
        o.addChild(pl, 1);
        var t = ALArt.label('CHEAT', 30, { color: [255, 130, 120] });
        t.setPosition(W / 2, H / 2 + 150);
        o.addChild(t, 2);
        var done = function (msg) { ALSave.flush(); ALUi.notice(o, msg, W / 2, H / 2 - 190, 22, [150, 255, 160], 10); ALSound.sfx('coin'); };
        var ITEMS = [
            ['+10,000 COINS', function () { ALSave.get().coins += 10000; done('+10,000 COINS'); }],
            ['UNLOCK ALL BEASTS', function () {
                var q = ALSave.get();
                for (i = 0; i < ALData.ORDER.length; i++) q.lv[ALData.ORDER[i]] = Math.max(1, q.lv[ALData.ORDER[i]] || 0);
                done('ALL BEASTS UNLOCKED');
            }],
            ['ALL BEASTS LV3', function () {
                var q = ALSave.get();
                for (i = 0; i < ALData.ORDER.length; i++) q.lv[ALData.ORDER[i]] = 3;
                done('ALL BEASTS LV3');
            }],
            ['UNLOCK ALL MAPS', function () {
                var q = ALSave.get();
                q.stage = ALData.STAGES;
                q.best = Math.max(q.best || 1, ALData.STAGES);
                done('ALL STAGES OPEN');
            }]
        ];
        for (i = 0; i < ITEMS.length; i++) o.add(ALUi.button(ITEMS[i][0], 300, 50, ITEMS[i][1], { size: 18 }), W / 2, y - i * 62);
        var cl = ALUi.button('CLOSE', 160, 44, function () { ctl.toTitle(); }, { art: 'plate', size: 17 });
        cl._back = true;
        o.add(cl, W / 2, y - ITEMS.length * 62 - 6);
        this.addChild(o, 20);
        this._cht = o;
    },

    _help: function () {
        var self = this;
        this._h = ALMenus.help(cc.winSize.width, cc.winSize.height, function () { self._h = null; });
        this.addChild(this._h, 20);
    },

    onBack: function () {
        if (this._h) { this._h._onBack(); return; }
        if (this._cht) { this.ctl.toTitle(); return; }
        this.ctl.exitGame();
    }
});

// toạ độ trên ảnh nền lobby_bg.jpg (px ảnh, gốc trên trái), đo theo mẫu A anh chọn 31/10 (gen/fx36/lobby_layouts.png ô A phóng
// 2,07 + lùi 100 px dọc như khung fx36/guide_lobbyA.png): chân thú giữa mặt bục tròn (đo trên nền thật), bảng tên / BEAST LAIR trên
// mặt trước bục; tâm VS, tâm 3 thẻ boss, bảng NEXT RIVALS, PLAY, HOW TO PLAY / SOUND
ALTitle.WIDE = 1.2;
/** Nút CHEAT chỉ hiện ở gói test (AL_CHEAT_PKGS). */
ALTitle.cheatOn = function () {
    var pkg = typeof NativeUtils !== 'undefined' && NativeUtils.getPackageNameJS ? NativeUtils.getPackageNameJS() : '';
    return AL_CHEAT_PKGS.indexOf(pkg) >= 0;
};
ALTitle.AT = {
    hero: [400, 628], heroW: 330, heroH: 290,
    name: [400, 690], stable: [400, 764],
    vs: [700, 514], vsH: 150,
    cardX: [905, 1107, 1309], cardY: 520, cardH: 215,
    rivals: [1107, 378],
    play: [1020, 712], help: [900, 838], snd: [1196, 838]
};
// cỡ nền lúc cỡ UI = 1 (máy 16:9: H / 1024 x 1,186 = 889 / 1536); logo cao LOGO_H đơn vị màn
ALTitle.S0 = 0.579;
ALTitle.LOGO_H = 118;

/**
 * Bảng kết quả. res = ALPlay._finish; gain = ALSave.matchEnd; act(kind) với kind 'next' | 'island' | 'retry' | 'stable' | 'map'.
 * Trái: thú + sao (thắng) / boss thắng (thua). Phải: các dòng thưởng + tin kéo người chơi đánh tiếp: HOT STREAK, rương sao
 * của đảo, SO CLOSE (thua khi còn 1 quân), LUCKY CHARM lượt sau, UPGRADE / DICE READY (nút STABLE nhún).
 * Thắng: thẻ boss màn kế trượt vào góc phải trên. Lần đầu hạ trùm đảo: ISLAND CLEARED! + sao bung, nút chính NEW ISLAND!
 * (bản đồ mở đảo mới).
 */
var ALResult = cc.Layer.extend({
    TIPS: ['TIP: TAP A BOSS CARD TO SEE WHEN ITS SKILL IS READY', 'TIP: SHIELD TILES ARE SAFE FROM KICKS',
        'TIP: PLAY A SHIELD CARD WHEN A BOSS IS RIGHT BEHIND YOU', 'TIP: FULL COMBO = GOLDEN DICE, PICK ANY NUMBER',
        'TIP: UPGRADE YOUR BEAST IN THE LAIR'],

    /**
     * Màn kết quả vẽ lại (anh 31/10 "gui victory / thua vẽ lại cho đẹp và wow hơn, các icon đã bị xấu"; art Codex fx34 al_res):
     * banner VICTORY! / DEFEAT / ISLAND CLEARED!, thú thắng giữa tia sáng xoay + quầng, 3 sao to trên ô sao trống, thưởng trong
     * bảng viền vàng rs_panel, nút x2 COINS xem quảng cáo (rs_adbtn có huy hiệu video) cùng dòng xu trong bảng.
     */
    ctor: function (res, animal, lv, gain, act) {
        this._super();
        var W = cc.winSize.width, H = cc.winSize.height, self = this, p = ALSave.get(), i;
        var isl = ALData.ISLANDS[ALData.island(res.stage)];
        // iOS ngang (khe tai thỏ safeX > 0): hai mép nền chỉ lật dải trời ngoài cùng như bàn, không gương lộ chuồng / ô bàn thừa
        // (tên SX đã là mảng lệch sao bên dưới)
        var safeX = ALUi.safeSide();
        ALMenus.backdrop(this, isl.bg, 175, false, ALResult.BG_EDGE);   // cả Android (anh 09/12)
        var ov = this.ov = new ALUi.Overlay(W, H, 0);
        this.addChild(ov, 5);
        this.act = act;
        var won = res.won, boss = ALData.isBossStage(res.stage), isle = won && boss && res.first;
        // banner: thắng bung từ nhỏ + loé + kim tuyến, thua rơi xuống rồi lắc
        var tn = isle ? 'ttl_island' : won ? 'ttl_victory' : 'ttl_defeat', ty = H - ALResult.TITLE_Y, t;
        if (ALArt.has(tn)) {
            t = ALArt.sprite(tn);
            ALArt.fit(t, Math.min(ALResult.TITLE_W, W - 300), ALResult.TITLE_H);
        } else {
            t = ALArt.label(isle ? 'ISLAND CLEARED!' : won ? 'VICTORY!' : 'DEFEAT', isle ? 48 : 54,
                { color: isle ? [140, 255, 170] : won ? [255, 214, 70] : [255, 120, 100] });
            t.fitWidth(W - 280);
        }
        t.setPosition(W / 2, ty);
        var k = t.getScale();
        t._k = k;
        this.addChild(t, 4);
        if (won) {
            t.setScale(k * 0.2);
            t.runAction(cc.sequence(cc.scaleTo(0.3, k * 1.1).easing(cc.easeBackOut()), cc.scaleTo(0.12, k)));
            this._glow('fxg_flash', W / 2, ty, [255, 236, 170], 3, 0.3, 1.9, 0.5);
            this._glow('fxg_glitter', W / 2, ty, [255, 226, 130], 3, 0.9, 1.9, 1.0);
        } else {
            t.setPositionY(ty + 120);
            t.runAction(cc.sequence(cc.moveTo(0.3, W / 2, ty).easing(cc.easeSineIn()), cc.rotateTo(0.06, -3), cc.rotateTo(0.06, 3),
                cc.rotateTo(0.05, 0)));
        }
        if (isle) this._burst(W / 2, ty);
        var king = res.bosses[3];
        var sub = isle ? isl.name + '  -  ' + (king ? king.name : '') + ' DEFEATED'
            : (boss ? 'BOSS STAGE ' : 'STAGE ') + ALData.stageName(res.stage) + (won ? ' CLEARED' : '');
        if (isle && res.stage === ALData.STAGES) sub = 'ALL 5 SKY ISLANDS ARE FREE!';
        var st = ALArt.label(sub, 21, { color: [255, 245, 225] });
        st.setPosition(W / 2, ty - ALResult.SUB_DY);
        st.fitWidth(W - 280);
        this.addChild(st, 4);
        var sl = ALArt.label('KICKS ' + res.stats.kicks + '    KICKED BACK ' + res.stats.lost + '    HOME ' + res.home + '/' + res.n, 14,
            { color: [210, 215, 230], lite: true });
        sl.setPosition(W / 2, ty - ALResult.SUB_DY - 23);
        this.addChild(sl, 4);
        // trái: người thắng
        var lx = Math.max(150 + safeX, W / 2 - ALResult.SIDE), ly = H * ALResult.HERO_Y;
        if (won) {
            // tia sáng vàng xoay chậm + quầng sau thú
            var ray = this._fxSprite('fx_rays', lx, ly + 8, [255, 214, 120], 2, 340, 170);
            if (ray) ray.runAction(cc.repeatForever(cc.rotateBy(18, 360)));
            this._fxSprite('fx_halo', lx, ly, [255, 190, 110], 2, 250, 210);
            var hero = ALArt.sprite(ALArt.pieceName(animal, lv, 'red'));
            ALArt.fit(hero, 196, 166);
            hero.setPosition(lx, ly);
            hero._k = hero.getScale();
            hero.setScale(hero._k * 0.3);
            hero.runAction(cc.sequence(cc.delayTime(0.1), cc.scaleTo(0.28, hero._k).easing(cc.easeBackOut())));
            this.addChild(hero, 3);
            // sao ván này: ô sao trống đủ 3, sao được bung lần lượt (loé + tiếng xu)
            var SX = [-70, 0, 70], SY = [0, 14, 0], SW = [54, 66, 54], sy0 = ly + ALResult.STAR_DY;
            for (i = 0; i < 3; i++) {
                var so = ALArt.sprite(ALArt.has('rw_star0') ? 'rw_star0' : 'star');
                ALArt.fit(so, SW[i], SW[i]);
                so.setPosition(lx + SX[i], sy0 + SY[i]);
                this.addChild(so, 4);
                if (i < res.stars) this._star(lx + SX[i], sy0 + SY[i], SW[i], 0.45 + i * 0.3);
            }
            if (res.stars > res.prevStars && res.prevStars > 0) {
                var nb = ALArt.label('NEW BEST!', 17, { color: [255, 230, 120] });
                nb.setPosition(lx, ly - 98);
                this.addChild(nb, 4);
                ALMenus.pulse(nb, 1.1);
            }
        } else {
            var wb = res.bosses[res.winner];
            this._fxSprite('fx_halo', lx, ly + 6, [255, 80, 60], 2, 250, 150);
            var card = ALArt.sprite(wb ? wb.card : 'boss_wolf');
            ALArt.fit(card, 134, 152);
            card.setPosition(lx, ly + 10);
            this.addChild(card, 3);
            var wl = ALArt.label((wb ? wb.name : '') + ' WINS', 21, { color: [255, 200, 180] });
            wl.setPosition(lx, ly - 90);
            wl.fitWidth(230);
            this.addChild(wl, 4);
        }
        // phải: thưởng + tin kéo người chơi đánh tiếp
        var rw = res.reward, rows = [];
        var row = function (ic, text, color, o) { rows.push({ ic: ic, t: text, rgb: color, o: o || {} }); };
        row('rw_coin', '+' + ALMenus.fmt(rw.coins) + ' COINS', [255, 230, 140], { coin: true, size: 24 });
        if (res.hotBonus > 0) {
            row('rw_fire', 'HOT STREAK x' + res.hot + ':  +' + Math.round(res.hotBonus * 100) + '% COINS', [255, 160, 70], { pulse: true });
        }
        if (won && gain.animal) row('rw_shard', '+' + rw.shards + ' ' + ALData.ANIMALS[gain.animal].name + ' SHARDS', [220, 180, 255]);
        var so2 = !won && res.n > 1 && res.home === res.n - 1;
        if (so2) row('', 'SO CLOSE! 1 PIECE AWAY', [255, 214, 70], { pulse: true, size: 22 });
        else if (!won && res.home === 0) {
            var tip = ALUi.wrap(ALArt.sentence(this.TIPS[Math.floor(Math.random() * this.TIPS.length)]), 36);
            for (i = 0; i < tip.length && i < 2; i++) row('', tip[i], [190, 220, 255], { size: 16, lite: true });
        }
        var fails = ALSave.failsOf(res.stage);
        if (!won && fails >= 2) {
            row('', fails >= 4 ? 'NEXT TRY: LUCKY CHARM - FULL CARDS!' : 'NEXT TRY: LUCKY CHARM +1 SHIELD +1 DASH', [255, 230, 120]);
        }
        if (won) {
            // rương sao của đảo: sẵn sàng hay còn thiếu mấy sao
            var ii = ALData.island(res.stage), have = ALSave.islandStars(ii), ready = false, need = 0;
            for (i = 0; i < ALData.STAR_CHESTS.length; i++) {
                var cs = ALSave.chestState(ii, i);
                if (cs === 'ready') ready = true;
                else if (cs === 'locked' && !need) need = ALData.STAR_CHESTS[i][0];
            }
            if (ready) row('rw_chest', 'STAR CHEST READY ON THE MAP!', [255, 214, 70], { pulse: true });
            else if (need) row('rw_chest', 'ISLAND STARS ' + have + '/' + ALData.PER * 3 + '  -  ' + (need - have) + ' MORE FOR A CHEST', [255, 236, 190]);
        }
        if (gain.unlocked && ALData.local(gain.unlocked) === 1) {
            row('rw_star', 'NEW ISLAND: ' + ALData.ISLANDS[ALData.island(gain.unlocked)].name + '!', [140, 255, 170], { pulse: true });
        }
        var ua = ALMenus.readyAnimal();
        if (ua) {
            var nc = ALSave.nextCost(ua), nl = (p.lv[ua] || 0) + 1, an = ALData.ANIMALS[ua].name;
            row(ALArt.pieceName(ua, Math.max(1, p.lv[ua] || 1), 'red'), nc.kind === 'unlock' ? 'NEW BEAST READY: ' + an + '!'
                : 'UPGRADE READY: ' + an + ' LV' + nl + (nl === 3 ? ' + SKILL!' : ' + SHIELD CARD!'), [170, 255, 170]);
        }
        var dr = ALSave.canDice();
        if (dr) {
            var nd = ALArt.dice(p.dice + 1);
            row(nd.name, 'DICE READY: ' + ALData.DICE[p.dice].name + '!', [196, 222, 255], { tint: nd.tint });
        }
        // bảng thưởng trượt từ phải vào, từng dòng hiện dần; dòng xu cao hơn (nút x2 COINS nằm cuối dòng), các dòng sau chia đều
        // khoảng giữa phụ đề và hàng nút
        var n = rows.length, by = H * 0.14, ptop = H - ALResult.PANEL_TOP, d0 = ALResult.ROW0_H, pad = 10;
        var dy = n > 1 ? Math.min(ALResult.ROW_DY, (ptop - by - 44 - d0 - pad * 2) / (n - 1)) : 0, ph = d0 + (n - 1) * dy + pad * 2;
        var pw = Math.min(ALResult.PANEL_W, W - lx - 130 - safeX), rx = Math.min(W - pw / 2 - 24 - safeX, W / 2 + ALResult.PANEL_DX);
        var pn = new cc.Node();
        pn.setCascadeOpacityEnabled(true);
        pn.setPosition(70, 0);
        pn.setOpacity(0);
        pn.runAction(cc.spawn(cc.moveTo(0.3, 0, 0).easing(cc.easeBackOut()), cc.fadeIn(0.2)));
        this.addChild(pn, 3);
        var pl = ALArt.has('rs_panel') ? ALUi.slice9('rs_panel', pw, ph, ALResult.PANEL_IN, 0.6) : ALUi.panel(pw, ph, 0.8);
        pl.setPosition(rx, ptop - ph / 2);
        pn.addChild(pl, 0);
        var x0 = rx - pw / 2 + 34, adOn = won && ALAds.rewardReady(), cy = ptop - pad - d0 / 2;
        for (var r = 0; r < n; r++) {
            var R = rows[r], y = r ? cy - d0 / 2 - dy / 2 - (r - 1) * dy : cy, big = !!R.o.coin;
            if (R.ic && ALArt.has(R.ic)) {
                var ic = ALArt.sprite(R.ic), iw = big ? 40 : Math.min(30, dy * 0.85);
                ALArt.fit(ic, iw, iw);
                if (R.o.tint) ic.setColor(cc.color(R.o.tint[0], R.o.tint[1], R.o.tint[2]));
                ic.setPosition(x0 + (big ? 2 : 0), y);
                pn.addChild(ic, 4);
            }
            var lb = ALArt.label(R.t, big ? R.o.size : Math.min(R.o.size || 18, Math.round(dy * 0.62)),
                { ax: 0, color: R.rgb, lite: !!R.o.lite, body: !!R.o.lite });
            lb.setPosition(x0 + (big ? 30 : 24), y);
            lb.fitWidth(pw - 74 - (big && adOn ? ALResult.AD_W + 10 : 0));
            lb.setOpacity(0);
            lb.runAction(cc.sequence(cc.delayTime(0.25 + r * 0.08), cc.fadeIn(0.15)));
            pn.addChild(lb, 4);
            if (R.o.pulse) ALMenus.pulse(lb, 1.06);
            if (big) this._coinLabel = lb;
        }
        // nút
        var side = Math.min(250, W / 2 - 110), main;
        if (isle && gain.unlocked) main = ALUi.button('NEW ISLAND!', 240, 64, function () { act('island'); }, { size: 24 });
        else if (won && res.stage < ALData.STAGES) main = ALUi.button('NEXT STAGE', 240, 64, function () { act('next'); }, { size: 24 });
        else if (won) main = ALUi.button('WORLD MAP', 240, 64, function () { act('map'); }, { size: 24 });
        else main = ALUi.button('RETRY', 240, 64, function () { act('retry'); }, { size: 24 });
        ov.add(main, W / 2, by);
        if ((isle && gain.unlocked) || so2) ALMenus.pulse(main, 1.07);
        var sb = ALUi.button('LAIR', 190, 52, function () { act('stable'); },
            { art: 'plate', size: 18, color: ua || dr ? [255, 230, 120] : null });
        ov.add(sb, W / 2 - side, by);
        if (ua || dr) ALMenus.pulse(sb, 1.08);
        var hb = ALUi.button('MAP', 190, 52, function () { act('map'); }, { art: 'plate', size: 18 });
        hb._back = true;
        ov.add(hb, W / 2 + side, by);
        if (adOn) {
            var dbl = this._adButton('x2 COINS', function () {
                dbl.setEnabled(false);
                ALAds.rewarded(function (ok) {
                    if (!ok) { dbl.setEnabled(true); return; }
                    var q = ALSave.get();
                    q.coins += rw.coins;
                    ALSave.flush();
                    dbl.setVisible(false);
                    self._coinLabel.setString('+' + ALMenus.fmt(rw.coins * 2) + ' COINS');
                    self._coinLabel.runAction(cc.sequence(cc.scaleTo(0.12, self._coinLabel.getScale() * 1.25), cc.scaleTo(0.12, self._coinLabel.getScale())));
                    ALSound.sfx('coin');
                });
            });
            ov.add(dbl, rx + pw / 2 - 12 - ALResult.AD_W / 2, cy);
            dbl.setOpacity(0);
            dbl.runAction(cc.sequence(cc.delayTime(0.5), cc.fadeIn(0.2)));
        }
        if (won && res.stage < ALData.STAGES) this._teaser(res.stage + 1);
        ALSound.sfx(won ? 'upgrade' : 'nomove');
    },

    /** Vệt sáng al_fx trắng nhuộm rgb, cộng sáng, cạnh dài px, độ đục op, đứng yên ở (x, y) lớp z (hiện dần). */
    _fxSprite: function (name, x, y, rgb, z, px, op) {
        if (!ALArt.has(name)) return null;
        var g = ALArt.sprite(name), cs = g.getContentSize();
        ALArt.additive(g);
        g.setColor(cc.color(rgb[0], rgb[1], rgb[2]));
        g.setScale(px / Math.max(cs.width, cs.height));
        g.setPosition(x, y);
        g._op = op;
        g.setOpacity(0);
        g.runAction(cc.fadeTo(0.4, op));
        this.addChild(g, z);
        return g;
    },

    /** Loé một lần: vệt sáng al_fx ở (x, y) to dần từ k0 tới k1 rồi tắt trong d giây. */
    _glow: function (name, x, y, rgb, z, k0, k1, d) {
        if (!ALArt.has(name)) return;
        var g = ALArt.sprite(name);
        ALArt.additive(g);
        g.setColor(cc.color(rgb[0], rgb[1], rgb[2]));
        g.setPosition(x, y);
        g.setScale(k0);
        this.addChild(g, z);
        g.runAction(cc.sequence(cc.spawn(cc.scaleTo(d, k1).easing(cc.easeSineOut()), cc.sequence(cc.delayTime(d * 0.4), cc.fadeOut(d * 0.6))),
            cc.removeSelf()));
    },

    /** Sao được ván này: sau delay giây bung trên ô sao trống (loé + tiếng xu). */
    _star: function (x, y, w, delay) {
        var self = this, sr = ALArt.sprite(ALArt.has('rw_star') ? 'rw_star' : 'star');
        ALArt.fit(sr, w, w);
        var sk = sr.getScale();
        sr._k = sk;
        sr.setPosition(x, y);
        sr.setScale(0);
        this.addChild(sr, 5);
        sr.runAction(cc.sequence(cc.delayTime(delay), cc.callFunc(function () {
            self._glow('fxg_flash', x, y, [255, 230, 150], 4, 0.15, 0.9, 0.35);
            ALSound.sfx('coin');
        }), cc.scaleTo(0.18, sk * 1.35).easing(cc.easeBackOut()), cc.scaleTo(0.1, sk)));
    },

    /**
     * Nút xem quảng cáo (anh 31/10 "btn x2 coin ads vẽ lại thêm biểu tượng video, làm nổi bật hơn các btn khác"): rs_adbtn cam
     * vàng có huy hiệu video tròn bên trái (Codex fx34), quầng sáng cam phập phồng sau nút, nút nhún, tia lấp lánh chạy trên mặt.
     */
    _adButton: function (text, cb) {
        var A = ALResult.ADBTN, w = ALResult.AD_W, k = w / A.w, h = A.h * k, n = new cc.Node();
        n.setCascadeOpacityEnabled(true);
        if (ALArt.has('fx_halo')) {
            var ha = ALArt.sprite('fx_halo'), hs = ha.getContentSize();
            ALArt.additive(ha);
            ha.setColor(cc.color(255, 170, 60));
            ha.setScale(w * 1.25 / hs.width, h * 2.4 / hs.height);
            ha.setOpacity(150);
            ha.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.45, 230), cc.fadeTo(0.45, 120))));
            n.addChild(ha, 0);
        }
        var bg = ALArt.sprite('rs_adbtn');
        bg.setScale(k);
        n.addChild(bg, 1);
        var lb = ALArt.label(text, 22, { color: [255, 255, 255] });
        lb.setPosition(((A.badge + A.w - A.end) / 2 - A.w / 2) * k, 3);
        lb.fitWidth((A.w - A.badge - A.end - 24) * k);
        n.addChild(lb, 2);
        if (ALArt.has('fxg_glint')) {
            var gl = ALArt.sprite('fxg_glint'), q = 0, GX = [0.05, 0.36, -0.12, 0.22];
            ALArt.additive(gl);
            gl.setScale(0);
            n.addChild(gl, 3);
            gl.runAction(cc.repeatForever(cc.sequence(cc.callFunc(function () {
                q = (q + 1) % GX.length;
                gl.setPosition(w * GX[q], h * (q % 2 ? 0.24 : -0.16));
            }), cc.spawn(cc.scaleTo(0.2, 0.2), cc.rotateBy(0.4, 90)), cc.scaleTo(0.2, 0), cc.delayTime(0.6))));
        }
        n._label = lb; n._bg = bg; n._w = w + 6; n._h = h + 6; n._cb = cb;
        n.setEnabled = function (on) {
            this._off = !on;
            this._bg.setColor(on ? cc.color(255, 255, 255) : cc.color(120, 120, 120));
            this._label.setOpacity(on ? 255 : 150);
        };
        ALMenus.pulse(n, 1.06);
        return n;
    },

    /** Sao bung tròn quanh (x, y) — lần đầu hạ trùm đảo. */
    _burst: function (x, y) {
        for (var i = 0; i < 14; i++) {
            var sp = ALArt.sprite('star'), a = i / 14 * Math.PI * 2;
            sp.setScale(0.35);
            sp.setPosition(x, y);
            sp.setOpacity(0);
            this.addChild(sp, 3);
            sp.runAction(cc.sequence(cc.delayTime(0.25), cc.fadeIn(0.05),
                cc.spawn(cc.moveBy(0.8, Math.cos(a) * 240, Math.sin(a) * 120).easing(cc.easeSineOut()), cc.rotateBy(0.8, 220),
                    cc.sequence(cc.delayTime(0.4), cc.fadeOut(0.4))),
                cc.removeSelf()));
        }
        ALSound.sfx('boss');
    },

    /**
     * Thẻ màn kế trượt vào góc phải trên: trùm đảo (ISLAND BOSS AHEAD!, thẻ to nháy đỏ) / boss chưa gặp (NEW RIVALS AHEAD!)
     * / còn lại ba thẻ boss màn kế.
     */
    _teaser: function (next) {
        var W = cc.winSize.width, H = cc.winSize.height, p = ALSave.get(), bs = ALData.bossesFor(next), list = [], head, color, i;
        if (ALData.isBossStage(next)) {
            list = [bs[3]];
            head = 'ISLAND BOSS AHEAD!';
            color = [255, 110, 80];
        } else {
            for (i = 1; i < 4; i++) if (!p.met[bs[i].id]) list.push(bs[i]);
            if (list.length) { head = list.length > 1 ? 'NEW RIVALS AHEAD!' : 'NEW RIVAL AHEAD!'; color = [255, 214, 70]; }
            else { list = [bs[1], bs[2], bs[3]]; head = 'NEXT: STAGE ' + ALData.stageName(next); color = [230, 235, 255]; }
        }
        var n = new cc.Node(), cx = W - 86 - ALUi.safeSide(), one = list.length === 1;
        n.setPosition(240, 0);
        this.addChild(n, 4);
        var hl = ALArt.label(head, 15, { color: color });
        hl.setPosition(cx, H - 26);
        hl.fitWidth(160);
        n.addChild(hl, 3);
        for (i = 0; i < list.length; i++) {
            var c = ALArt.sprite(list[i].card), off = i - (list.length - 1) / 2;
            ALArt.fit(c, one ? 82 : 58, one ? 94 : 66);
            c.setPosition(cx + off * 38, H - 92 - Math.abs(off) * 4);
            c.setRotation(off * 9);
            n.addChild(c, 1 + (off === 0 ? 1 : 0));
            if (list[i].king) {
                c.runAction(cc.repeatForever(cc.sequence(cc.tintTo(0.45, 255, 140, 120), cc.tintTo(0.45, 255, 255, 255))));
            }
        }
        if (one) {
            var nm = ALArt.label(list[0].name, 14, { color: [255, 236, 210] });
            nm.setPosition(cx, H - 150);
            nm.fitWidth(160);
            n.addChild(nm, 3);
        }
        n.runAction(cc.sequence(cc.delayTime(1.0), cc.moveTo(0.35, 0, 0).easing(cc.easeBackOut()),
            cc.callFunc(function () { ALSound.sfx(one && list[0].king ? 'boss' : 'shield'); })));
    },

    onBack: function () { this.act('map'); }
});
// bố cục màn kết quả (đơn vị thiết kế, màn cao ~500): tâm banner cách đỉnh + khung banner, phụ đề dưới banner, cột thú lệch trái
// tâm màn, cao thú (x H), sao trên thú, bảng thưởng (rộng tối đa, tâm lệch phải tâm màn, đỉnh cách đỉnh màn, viền px khung
// rs_panel, cao dòng xu / dòng thường tối đa), nút quảng cáo (rộng)
ALResult.TITLE_Y = 62;
// iOS ngang: px mép ảnh nền bàn (bg_<đảo>) lật xen kẽ ra hai bên — như ALBoard (B36 EDGE 64)
ALResult.BG_EDGE = [64, 64];
ALResult.TITLE_W = 470;
ALResult.TITLE_H = 116;
ALResult.SUB_DY = 70;
ALResult.SIDE = 260;
ALResult.HERO_Y = 0.43;
ALResult.STAR_DY = 106;
ALResult.PANEL_W = 450;
ALResult.PANEL_DX = 200;
ALResult.PANEL_TOP = 170;
ALResult.PANEL_IN = 34;
ALResult.ROW0_H = 60;
ALResult.ROW_DY = 38;
ALResult.AD_W = 190;
ALResult.ADBTN = { w: 380, h: 99, badge: 109, end: 10 };
