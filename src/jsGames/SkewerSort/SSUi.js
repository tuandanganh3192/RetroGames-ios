// FILE: src/jsGames/SkewerSort/SSUi.js
/**
 * Popup + toast của Skewer Sort. host = lớp đang treo (SSLobby / SSBoard) có host.stage (node khung 1080), host.HH
 * và host._popups (ngăn xếp popup — phím back đóng popup trên cùng trước).
 *
 * Popup nằm z 500 trong stage, chạm bị nuốt bởi lớp chặn của chính nó (listener gắn sau trên node nằm trên nên nhận
 * trước bàn chơi). Nút trong popup cũng gắn listener riêng (SSArt.button) — nằm trên lớp chặn nên nhận trước nữa.
 */
var SSUi = (function () {
    var ORANGE = [255, 168, 50], CREAM = [255, 240, 214], MUTED = [214, 196, 240];

    /**
     * Màu chữ trong popup theo nền khung: Halloween nền tím đậm -> chữ sáng; Noel nền kem (SSArt.panel, anh 30/10 chọn
     * mẫu 2) -> chữ nâu / đỏ đậm, bóng nhạt. head = tên thẻ, body = mô tả, bad = lý do thua, gold = xu, good = +N FREE,
     * off = sao chưa đạt.
     */
    function pal() {
        if (SSArt.T.pn) return { head: [170, 34, 38], body: [112, 74, 52], bad: [196, 40, 40], gold: [214, 120, 16],
                                 good: [40, 146, 56], off: [214, 196, 168], shadow: [0, -3, 40] };
        return { head: CREAM, body: MUTED, bad: [255, 120, 120], gold: [255, 220, 90], good: [140, 240, 110],
                 off: [70, 50, 90], shadow: true };
    }

    /** Chỗ nút đóng (x) góc phải trên: Noel góc đó có bánh sao -> hạ xuống dưới bánh, lấn ra ngoài viền phải (trong
     *  viền thì chạm ô màn số 4 / số xu). */
    function closeAt(p) { return SSArt.T.pn ? [p.w + 20, p.h - 185] : [p.w - 40, p.h - 40]; }

    function popup(host, o) {
        o = o || {};
        var HH = host.HH, w = o.w || 860, h = o.h || 900;
        var root = new cc.Node();
        root.setContentSize(cc.size(1080, HH));
        host.stage.addChild(root, 500 + host._popups.length);
        var dim = SSArt.sprite('ui_white');
        dim.setScale(1080 / 8 + 1, HH / 8 + 1);
        dim.setPosition(540, HH / 2);
        dim.setColor(cc.color(8, 2, 16));
        dim.setOpacity(0);
        dim.runAction(cc.fadeTo(0.15, o.dim === undefined ? 190 : o.dim));
        root.addChild(dim, 0);
        var panel = new cc.Node();
        panel.setContentSize(cc.size(w, h));
        panel.setAnchorPoint(0.5, 0.5);
        panel.setPosition(540, o.y || HH / 2);
        root.addChild(panel, 1);
        var bg = (o.bg && o.bg(w, h)) || SSArt.panel(w, h, o.title ? (o.ribW || Math.round(w * 0.82)) : 0, o.rib);
        bg.setPosition(w / 2, h / 2);
        panel.addChild(bg, 0);
        var tAt = bg.plaque || bg.rib;
        if (o.title && o.titleFrame && tAt && SSArt.has(o.titleFrame)) {
            // tiêu đề dựng sẵn đúng màu / viền của mẫu (bảng chọn màn): vẽ scale 1 tại tâm biển tên / băng rôn
            var ts = SSArt.sprite(o.titleFrame);
            ts.setPosition(tAt.x, tAt.y);
            panel.addChild(ts, 3);
            panel._title = ts;
        } else if (o.title && bg.plaque) {
            // khung riêng có biển tên (bảng chọn màn Halloween): chữ cam trên thân biển gỗ, thu cho lọt biển
            var tp = SSArt.label(o.title, 84, { color: ORANGE, shadow: [0, -5, 200] });
            var tps = tp.getContentSize(), tpk = tp.getScale();
            tp.setScale(tpk * Math.min(1, bg.plaque.w / (tps.width * tpk)));
            tp.setPosition(w / 2, bg.plaque.y);
            panel.addChild(tp, 3);
            panel._title = tp;
        } else if (o.title && bg.rib) {
            // Noel: tiêu đề trắng kem trên băng rôn, thu nhỏ cho lọt dải xanh
            var tr = SSArt.label(o.title, Math.min(o.titleSize || 92, 80), { font: 'title', color: [255, 250, 232],
                                                                               shadow: [0, -5, 160] });
            var tcs = tr.getContentSize(), tk = tr.getScale();
            tr.setScale(tk * Math.min(1, bg.rib.w / (tcs.width * tk), bg.rib.h * 1.25 / (tcs.height * tk)));
            tr.setPosition(w / 2, bg.rib.y);
            panel.addChild(tr, 2);
            panel._title = tr;
        } else if (o.title) {
            var t = SSArt.label(o.title, o.titleSize || 92, { font: 'title', color: ORANGE, shadow: [0, -6, 170] });
            t.setPosition(w / 2, h - 86);
            panel.addChild(t, 2);
            panel._title = t;
        }
        panel.setScale(0.75);
        panel.runAction(cc.scaleTo(0.22, 1).easing(cc.easeBackOut()));
        var p = { root: root, panel: panel, w: w, h: h, closed: false };
        p.close = function (then) {
            if (p.closed) return;
            p.closed = true;
            var i = host._popups.indexOf(p);
            if (i >= 0) host._popups.splice(i, 1);
            root.runAction(cc.sequence(cc.fadeOut(0.1), cc.callFunc(function () {
                root.removeFromParent(true);
                if (then) then();
            })));
            root.setCascadeOpacityEnabled(true);
        };
        p.back = o.onBack || null;
        SSArt.blocker(dim, o.tapOutside ? function () { if (!p.closed) o.tapOutside(); } : null);
        host._popups.push(p);
        return p;
    }

    /** Nút nằm trong popup (toạ độ panel). */
    function addBtn(p, color, x, y, w, h, text, size, cb, opt) {
        var b = SSArt.button(color, w, h, text, size, function () { if (!p.closed) cb(); }, opt);
        b.setPosition(x, y);
        p.panel.addChild(b, 5);
        return b;
    }

    function icon(name, size) {
        var s = SSArt.sprite(name), cs = s.getContentSize();
        s.setScale(size / Math.max(1, Math.max(cs.width, cs.height)));
        return s;
    }

    function toast(host, text, o) {
        o = o || {};
        if (host._toast && host._toast.getParent()) host._toast.removeFromParent(true);
        var node = new cc.Node();
        var lab = SSArt.label(text, o.size || 50, { color: o.color || CREAM, w: 900 });
        var cs = lab.getContentSize(), k = lab.getScale();
        var w = Math.min(980, cs.width * k + 90), h = cs.height * k + 48;
        var bg = SSArt.s9('ui_panel_dark', w, h);
        node.addChild(bg, 0);
        node.addChild(lab, 1);
        if (o.icon) {
            var ic = icon(o.icon, 70);
            ic.setPosition(-w / 2 + 10, 0);
            node.addChild(ic, 2);
        }
        node.setPosition(540, o.y || host.HH * 0.56);
        host.stage.addChild(node, 450);
        node.setCascadeOpacityEnabled(true);
        node.setScale(0.6);
        node.runAction(cc.sequence(cc.scaleTo(0.15, 1).easing(cc.easeBackOut()), cc.delayTime(o.time || 1.3),
                                   cc.spawn(cc.fadeOut(0.25), cc.moveBy(0.25, 0, 40)), cc.removeSelf(true)));
        host._toast = node;
    }

    /** Thẻ giới thiệu của một yếu tố: { icon, title, text }. */
    function cardOf(c) {
        if (c.type === 'story') {
            var S = SSText.STORY[c.id];
            return { icon: S.icon, title: S.title, text: S.text, tag: SSText.UI.story };
        }
        if (c.type === 'boost') {
            var B = SSText.BOOST[c.id];
            return { icon: 'bo_' + c.id, title: B.name, text: B.text, tag: SSText.UI.newBooster,
                     extra: '+' + SSDefs.FREE_ON_UNLOCK + ' FREE' };
        }
        var id = c.id;
        if (id.indexOf('c_') === 0) {
            var k = id.slice(2), K = SSText.KINDS[k];
            return { icon: 'cust_' + k, title: K.name, text: K.text, tag: 'NEW CUSTOMER' };
        }
        if (SSText.OBST[id]) {
            var ic = { web: 'ob_web', stone: 'ob_rock', mummy: 'ob_bandage', coffin: 'ob_lid' }[id];
            return { icon: ic, title: SSText.OBST[id].title, text: SSText.OBST[id].text, tag: 'NEW OBSTACLE' };
        }
        var I = SSText.INTRO[id] || { title: id, text: '' };
        var ii = { basic: 'item_03', layers: 'item_05', seats2: 'cust_double' }[id] || 'ic_pumpkin';
        return { icon: ii, title: I.title, text: I.text, tag: id === 'basic' ? 'WELCOME!' : 'TIP' };
    }

    function introCards(host, list, done) {
        if (!list.length) { done(); return; }
        var c = cardOf(list[0]), rest = list.slice(1);
        var p = popup(host, { w: 880, h: 980, title: c.tag, titleSize: 76 });
        var w = p.w, h = p.h;
        // icon nhỏ lại + đẩy lên để thân chữ đủ 4 dòng trên nút (thân chữ 46 px, ~57 px mỗi dòng)
        // nhân vật (khách / Hazel) to hơn icon thường (anh 27/10: "npc ở các popup cho to lên")
        var npc = c.icon.indexOf('cust_') === 0 || c.icon.indexOf('hazel_') === 0;
        var ic = icon(c.icon, npc ? 310 : c.icon.indexOf('item_') === 0 ? 290 : 240);
        ic.setPosition(w / 2, h - 320);
        p.panel.addChild(ic, 3);
        ic.runAction(cc.repeatForever(cc.sequence(cc.moveBy(0.9, 0, 14).easing(cc.easeSineInOut()),
                                                  cc.moveBy(0.9, 0, -14).easing(cc.easeSineInOut()))));
        if (c.extra) {
            var ex = SSArt.label(c.extra, 52, { color: pal().good, shadow: pal().shadow });
            ex.setPosition(w / 2 + 170, h - 230);
            ex.setRotation(12);
            p.panel.addChild(ex, 4);
        }
        var t = SSArt.label(c.title, 70, { color: pal().head, shadow: pal().shadow });
        t.setPosition(w / 2, h - 520);
        p.panel.addChild(t, 3);
        var body = SSArt.label(c.text, 46, { color: pal().body, w: w - 120 });
        body.setAnchorPoint(0.5, 1);
        body.setPosition(w / 2, h - 568);
        p.panel.addChild(body, 3);
        var next = function () { introCards(host, rest, done); };
        var go = function () {
            // thẻ vật phẩm mới: icon rời thẻ bay về đúng ô của nó trên thanh vật phẩm (anh 27/10: "ấn ok thì item bay về
            // vị trí để user dễ hiểu"); thẻ sau / vào ván chờ icon đáp xong
            if (list[0].type === 'boost' && host._boostFly) {
                var from = p.panel.convertToWorldSpace(ic.getPosition()), sc = ic.getScale() * p.panel.getScale();
                ic.setVisible(false);
                if (ex) ex.setVisible(false);
                host._boostFly(list[0].id, from, sc, next);
                p.close();
                return;
            }
            p.close(next);
        };
        p.back = go;
        addBtn(p, 'green', w / 2, 110, 440, 130, rest.length ? SSText.UI.next : SSText.UI.go, 58, go);
    }

    /**
     * PAUSED. Theme có bộ gỗ (SSArt.wood): dựng đúng mẫu anh chọn 31/10 (Halloween mẫu 2 ván sơn đóng đinh, Noel mẫu 3
     * biển gỗ phủ tuyết) — khung ss_pz_panel + tiêu đề pz_title (SSArt.pausePanel), nút ván gỗ + chữ dựng sẵn bt_*.
     * PZ = số đo trên mẫu đổi ra px game theo bề ngang khung, tính từ góc dưới-trái khung: w / h = node popup, big =
     * RESUME / RESTART / HOME [x, y, rộng, cao mặt sơn] (cách đều — anh 31/10 "3 nút này ko cách đều": mẫu vẽ lệch
     * 183 / 163 px, giữ nút trên + dưới, nút giữa vào chính giữa), bi = [cao icon, tâm x icon, tâm x chữ, dời dọc] (mẫu: icon một
     * cột bên trái, chữ căn giữa phần bên phải), tg = SOUND / MUSIC, ti = [cao icon, khe icon - chữ, dời dọc] (cụm icon +
     * chữ căn giữa). SOUND / MUSIC bật = ván 'toggle' (tím / nâu), tắt = xám + chữ OFF.
     */
    var PZ = {
        halloween: { w: 730, h: 781, big: [[365, 614, 600, 140], [365, 441, 600, 140], [365, 268, 600, 140]],
                     bi: [98, -148, 66, 0], tg: [[198, 108, 282, 93], [525, 108, 282, 93]], ti: [62, 12, -3] },
        noel: { w: 775, h: 747, big: [[387, 619, 564, 136], [387, 439, 564, 136], [387, 259, 564, 136]],
                bi: [102, -168, 75, 3], tg: [[208, 95, 318, 100], [554, 95, 318, 100]], ti: [62, 12, 5] }
    };

    function pause(host, h) {
        var pr = SSSave.get(), Z = SSArt.wood() && PZ[SSArt.theme];
        if (!Z) return pauseGloss(host, h, pr);
        var p = popup(host, { w: Z.w, h: Z.h, title: SSText.UI.paused, titleFrame: 'pz_title', bg: SSArt.pausePanel });
        p.back = function () { p.close(h.resume); };
        [['green', 'resume', 'gl_play', 'resume'], ['orange', 'restart', 'ic_retry', 'restart'],
         ['purple', 'home', 'ic_home', 'home']].forEach(function (a, i) {
            var B = Z.big[i];
            addBtn(p, a[0], B[0], B[1], B[2], B[3], null, 0, function () { p.close(h[a[3]]); },
                   { wood: true, textFrames: ['bt_' + a[1]], icon: a[2], iconH: Z.bi[0], iconX: Z.bi[1],
                     textX: Z.bi[2], dy: Z.bi[3] });
        });
        function toggle(i, name, on, flip, icOn, icOff) {
            var B = Z.tg[i];
            function fr() { return ['bt_' + name + (on ? '_on' : '_off')]; }
            var b = addBtn(p, on ? 'toggle' : 'gray', B[0], B[1], B[2], B[3], null, 0, function () {
                on = flip();
                b.setFrames(fr(), on ? 'toggle' : 'gray');
                b.setIcon(on ? icOn : icOff);
            }, { wood: true, textFrames: fr(), icon: on ? icOn : icOff, iconH: Z.ti[0], gap: Z.ti[1], dy: Z.ti[2] });
            return b;
        }
        toggle(0, 'sound', pr.sfx, function () { pr.sfx = !pr.sfx; SSSave.flush(); return pr.sfx; }, 'ic_sound', 'ic_mute');
        toggle(1, 'music', pr.music, function () {
            pr.music = !pr.music; SSSave.flush();
            if (h.music) h.music(pr.music);
            return pr.music;
        }, 'ic_music', 'ic_music');
        return p;
    }

    /** PAUSED khung bóng cũ (theme không có bộ gỗ). */
    function pauseGloss(host, h, pr) {
        var p = popup(host, { w: 800, h: 1040, title: SSText.UI.paused });
        var w = p.w, y = p.h - 260;
        p.back = function () { p.close(h.resume); };
        addBtn(p, 'green', w / 2, y, 520, 140, SSText.UI.resume, 60, function () { p.close(h.resume); }, { icon: 'gl_play', iconSize: 60 });
        addBtn(p, 'orange', w / 2, y - 170, 520, 140, SSText.UI.restart, 60, function () { p.close(h.restart); }, { icon: 'ic_retry', iconSize: 70 });
        addBtn(p, 'purple', w / 2, y - 340, 520, 140, SSText.UI.home, 60, function () { p.close(h.home); }, { icon: 'ic_home', iconSize: 70 });
        function lbl(name, on) { return name + ': ' + (on ? SSText.UI.on : SSText.UI.off); }
        var bs = addBtn(p, pr.sfx ? 'purple' : 'gray', w / 2 - 175, y - 530, 330, 120, lbl(SSText.UI.sound, pr.sfx), 44, function () {
            pr.sfx = !pr.sfx; SSSave.flush(); bs.setText(lbl(SSText.UI.sound, pr.sfx));
        });
        var bm = addBtn(p, pr.music ? 'purple' : 'gray', w / 2 + 175, y - 530, 330, 120, lbl(SSText.UI.music, pr.music), 44, function () {
            pr.music = !pr.music; SSSave.flush(); bm.setText(lbl(SSText.UI.music, pr.music));
            if (h.music) h.music(pr.music);
        });
        return p;
    }

    /**
     * Hazel (nửa trên, cắt ngang eo) đứng sau mép trên popup: z âm trong panel nên vết cắt nằm dưới khung. Cỡ 1,35
     * (anh 27/10: "npc ở các popup cho to lên"; cũ 1 = cao 257).
     */
    function hazelOver(p, pose) {
        var hz = SSArt.sprite('hazel_' + pose + '_top');
        hz.setAnchorPoint(0.5, 0);
        hz.setPosition(p.w / 2, p.h - 60);
        p.panel.addChild(hz, -1);
        hz.setScale(0.8);
        hz.runAction(cc.sequence(cc.delayTime(0.12), cc.scaleTo(0.25, 1.35).easing(cc.easeBackOut())));
        return hz;
    }

    function stars(p, n, y) {
        for (var i = 0; i < 3; i++) {
            var s = icon('ic_star', i === 1 ? 190 : 150);
            s.setPosition(p.w / 2 + (i - 1) * 190, y + (i === 1 ? 30 : 0));
            if (i >= n) { var off = pal().off; s.setColor(cc.color(off[0], off[1], off[2])); }
            s.setScale(0.01);
            s.runAction(cc.sequence(cc.delayTime(0.25 + i * 0.18), cc.scaleTo(0.25, (i === 1 ? 190 : 150) / 150).easing(cc.easeBackOut())));
            p.panel.addChild(s, 4);
        }
    }

    /** Tia sáng vàng xoay chậm + quầng sáng sau dãy sao, sao nhỏ loé quanh (bảng thắng). Nằm dưới tiêu đề (z 1). */
    function shine(p, y) {
        var g = SSArt.fx('fx_glow');
        g.setPosition(p.w / 2, y + 20);
        g.setColor(cc.color(255, 190, 90));
        g.setScale(3.2);
        g.setOpacity(0);
        p.panel.addChild(g, 1);
        g.runAction(cc.sequence(cc.delayTime(0.2), cc.fadeTo(0.3, 150)));
        var ry = SSArt.fx('fx_rays');
        ry.setPosition(p.w / 2, y + 20);
        ry.setColor(cc.color(255, 200, 110));
        ry.setScale(0.4);
        ry.setOpacity(0);
        p.panel.addChild(ry, 1);
        ry.runAction(cc.sequence(cc.delayTime(0.2), cc.spawn(cc.fadeTo(0.3, 210), cc.scaleTo(0.4, 1.9).easing(cc.easeBackOut()))));
        ry.runAction(cc.repeatForever(cc.rotateBy(8, 360)));
        p.panel.runAction(cc.repeatForever(cc.sequence(cc.delayTime(0.22), cc.callFunc(function () {
            var st = SSArt.fx('fx_star'), a = Math.random() * Math.PI * 2, r = 150 + Math.random() * 190;
            st.setPosition(p.w / 2 + Math.cos(a) * r * 1.2, y + 20 + Math.sin(a) * r * 0.55);
            st.setScale(0);
            p.panel.addChild(st, 6);
            st.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.25, 0.22 + Math.random() * 0.2), cc.rotateBy(0.5, 60)),
                                     cc.scaleTo(0.25, 0), cc.removeSelf(true)));
        }))));
    }

    function win(host, n, nStars, reward, onNext, onHome) {
        var p = popup(host, { w: 860, h: 900, title: SSText.UI.complete, titleSize: 84 });
        var w = p.w, h = p.h;
        hazelOver(p, 'happy');
        shine(p, h - 300);
        stars(p, nStars, h - 300);
        var row = new cc.Node();
        var coin = icon('ic_coin', 90);
        var r = SSArt.label('+' + reward, 80, { color: pal().gold, shadow: pal().shadow, ax: 0 });
        coin.setPosition(-60, 0);
        r.setPosition(0, 0);
        row.addChild(coin);
        row.addChild(r);
        row.setPosition(w / 2 - 20, h - 520);
        p.panel.addChild(row, 4);
        p.back = function () { p.close(onHome); };
        addBtn(p, 'green', w / 2 + 70, 120, 520, 140, SSText.UI.next, 64, function () { p.close(onNext); }, { icon: 'gl_play', iconSize: 60 });
        var hb = SSArt.roundButton('ic_home', 130, function () { if (!p.closed) p.close(onHome); });
        hb.setPosition(w / 2 - 300, 120);
        p.panel.addChild(hb, 5);
        return p;
    }

    function reasonOf(why, kind) {
        if (why === 'time') return { text: SSText.UI.timeUp, icon: 'ic_clock' };
        if (why === 'stuck') return { text: SSText.UI.noMoves, icon: 'ic_cross' };
        var K = SSText.KINDS[kind] || { name: 'Customer' };
        return { text: K.name.toUpperCase() + SSText.UI.left, icon: 'cust_' + (kind || 'normal') };
    }

    function lose(host, why, kind, onRetry, onHome) {
        var p = popup(host, { w: 860, h: 860, title: SSText.UI.failed, titleSize: 84 });
        var w = p.w, h = p.h, R = reasonOf(why, kind);
        hazelOver(p, 'sad');
        var ic = icon(R.icon, R.icon.indexOf('cust_') === 0 ? 270 : 220);
        ic.setPosition(w / 2, h - 330);
        p.panel.addChild(ic, 3);
        var t = SSArt.label(R.text, 64, { color: pal().bad, shadow: pal().shadow });
        t.setPosition(w / 2, h - 540);
        p.panel.addChild(t, 3);
        p.back = function () { p.close(onHome); };
        addBtn(p, 'orange', w / 2 + 70, 120, 520, 140, SSText.UI.retry, 64, function () { p.close(onRetry); }, { icon: 'ic_retry', iconSize: 70 });
        var hb = SSArt.roundButton('ic_home', 130, function () { if (!p.closed) p.close(onHome); });
        hb.setPosition(w / 2 - 300, 120);
        p.panel.addChild(hb, 5);
        return p;
    }

    function revive(host, why, kind, onWatch, onNo) {
        var p = popup(host, { w: 860, h: 1000, title: SSText.UI.cont, titleSize: 90 });
        var w = p.w, h = p.h, R = reasonOf(why, kind);
        hazelOver(p, 'sad');
        var ic = icon(R.icon, R.icon.indexOf('cust_') === 0 ? 250 : 200);
        ic.setPosition(w / 2, h - 300);
        p.panel.addChild(ic, 3);
        var t = SSArt.label(R.text, 60, { color: pal().bad, shadow: pal().shadow });
        t.setPosition(w / 2, h - 490);
        p.panel.addChild(t, 3);
        // dòng phụ neo mép trên, chữ 2 dòng mọc xuống vẫn chừa khoảng trên nút WATCH (đỉnh nút = 330)
        var sub = why === 'time' ? SSText.UI.reviveTime : why === 'stuck' ? SSText.UI.reviveStuck : SSText.UI.reviveOrder;
        var s = SSArt.label(sub, 44, { color: pal().body, w: w - 120 });
        s.setAnchorPoint(0.5, 1);
        s.setPosition(w / 2, h - 550);
        p.panel.addChild(s, 3);
        p.back = function () { p.close(onNo); };
        addBtn(p, 'green', w / 2, 260, 560, 140, SSText.UI.watch, 64, function () { p.close(onWatch); }, { icon: 'ic_tv', iconSize: 80 });
        addBtn(p, 'gray', w / 2, 100, 420, 110, SSText.UI.noThanks, 46, function () { p.close(onNo); });
        return p;
    }

    /** Mua vật phẩm id: bằng xu hoặc xem video. done(true) nếu có thêm vật phẩm. */
    function buy(host, id, done) {
        var B = SSText.BOOST[id], pr = SSSave.get(), price = SSDefs.PRICE[id];
        var p = popup(host, { w: 860, h: 1160, title: B.name, titleSize: 90 });
        var w = p.w, h = p.h;
        var ic = icon('bo_' + id, 230);
        ic.setPosition(w / 2, h - 290);
        p.panel.addChild(ic, 3);
        var body = SSArt.label(B.text, 46, { color: pal().body, w: w - 120 });
        body.setAnchorPoint(0.5, 1);
        body.setPosition(w / 2, h - 420);
        p.panel.addChild(body, 3);
        var have = new cc.Node();
        var ci = icon('ic_coin', 64);
        ci.setPosition(-40, 0);
        var cl = SSArt.label(String(pr.coins), 52, { color: pal().gold, ax: 0 });
        have.addChild(ci);
        have.addChild(cl);
        have.setPosition(w / 2 - 20, h - 650); // mô tả 3 dòng kết thúc ~h-595, đỉnh nút BUY = 400
        p.panel.addChild(have, 3);
        var finish = function (ok) { p.close(function () { if (done) done(ok); }); };
        p.back = function () { finish(false); };
        var bb = addBtn(p, 'orange', w / 2, 330, 560, 140, SSText.UI.buy + '  ' + price, 60, function () {
            if (pr.coins < price) { toast(host, SSText.UI.notEnough, { icon: 'ic_coin' }); return; }
            pr.coins -= price;
            pr.bag[id] = (pr.bag[id] || 0) + 1;
            SSSave.flush();
            SSSound.play('coin');
            Analytics.logEvent('ss_booster_buy', id);
            finish(true);
        }, { icon: 'ic_coin', iconSize: 76 });
        if (pr.coins < price) bb.setEnabled(false);
        // mỗi vật phẩm chỉ 1 video mỗi màn (anh 27/10); host._adUsed do SSBoard dựng lại mỗi màn
        var used = host._adUsed || (host._adUsed = {});
        var vb = addBtn(p, used[id] ? 'gray' : 'green', w / 2, 170, 560, 130,
                        used[id] ? SSText.UI.adUsed : SSText.UI.free + '1', used[id] ? 44 : 56, function () {
            if (used[id]) { toast(host, SSText.UI.adUsed, { icon: 'ic_tv' }); return; }
            var ads = MyGameAds.getInstance();
            if (!ads.isRewardedForRewardReady()) { toast(host, SSText.UI.adNotReady); return; }
            var got = false, settled = false;
            var settle = function () {
                if (settled) return;
                settled = true;
                CasualAds.afterAd(function () {
                    if (got) {
                        used[id] = true;
                        pr.bag[id] = (pr.bag[id] || 0) + 1;
                        SSSave.flush();
                        Analytics.logEvent('ss_booster_ad', id);
                    }
                    finish(got);
                });
            };
            var shown = ads.showRewardedForReward(function () { got = true; }, settle);
            if (!shown) settle();
        }, used[id] ? undefined : { icon: 'ic_tv', iconSize: 70 });
        if (used[id]) vb.setEnabled(false);
        var cb = SSArt.roundButton('gl_close', 100, function () { if (!p.closed) finish(false); });
        cb.setPosition(closeAt(p)[0], closeAt(p)[1]);
        p.panel.addChild(cb, 6);
        return p;
    }

    /**
     * Bảng chọn màn (anh 31/10 chọn mẫu Codex: Halloween mẫu 1 bí ngô trên khung gỗ tím có biển tên + dơi, Noel mẫu B
     * bánh quy gừng tròn trong khung kẹo gậy; anh dặn "phải giống hoàn toàn demo"), trang 20 màn (4 x 5). Khung = ảnh
     * dựng sẵn (SSArt.levelPanel, ss_lv_panel.webp); ô / nút / chữ = trang ss_ui (tools/ss_ui_art.py) đã đúng cỡ game
     * nên vẽ scale 1: lv_done = đã qua (sao dưới số) / lv_now = màn đang tới (quầng sáng phập phồng + nhún) / lv_lock =
     * chưa mở (ổ khoá dưới số, chạm không ăn). Số / "1/3" / tiêu đề là chữ dựng sẵn đúng màu + viền của mẫu (lv_d*,
     * lv_k*, lv_p*, lv_title). Ảnh ô neo ở tâm THÂN ô (T.ui.tileAy: cuống bí / nhành ô rô thò lên trên). onPick(n).
     *
     * LV = số đo trên ảnh mẫu (scratch-mh/ss-levels/xem/H1.png, N2.png) đổi ra px game theo bề ngang khung (mẫu 453 /
     * 431 px -> 920), toạ độ tính từ góc dưới-trái khung: h = cao node popup, y = dời so với giữa màn, col / row =
     * khoảng cách ô, top = y tâm thân ô hàng đầu, num / numK = tâm số ô mở / khoá so với tâm thân, star = [cỡ, khoảng,
     * y], lock = [frame, cỡ, y], close = [x, y], nav = [lệch x hai mũi tên, y], pill / page = y biển số trang / chữ
     * "1/3", sprig = [lệch x, y] nhành trang trí cạnh mũi tên (Noel).
     */
    var LV = {
        halloween: { h: 1162, y: 40, col: 200, row: 201, top: 953, num: 10, numK: 15, star: [39, 42, -63],
                     lock: ['ic_lock', 56, -53], close: [850, 1117], nav: [203, -83], pill: -85, page: -88 },
        noel: { h: 1422, y: 0, col: 193, row: 200, top: 1093, num: 1, numK: 15, star: [37, 42, -60],
                lock: ['lv_padlock', 56, -42], close: [912, 1417], nav: [195, 120], pill: 113, page: 115,
                sprig: [295, 111] }
    };

    /** Chuỗi ghép từ chữ dựng sẵn (lv_<set>0..9, lv_pslash), tâm ở (0, 0), scale 1. */
    function lvText(str, set) {
        var names = [];
        for (var i = 0; i < str.length; i++) names.push(str.charAt(i) === '/' ? 'lv_pslash' : 'lv_' + set + str.charAt(i));
        return SSArt.frameText(names, set === 'k' ? 2 : 6);           // viền hai chữ chồng nhẹ cho khít như chữ thường
    }

    /** Nút ảnh dựng sẵn (mũi tên / đóng) vẽ scale 1, vùng chạm theo cạnh dài của ảnh. */
    function lvButton(frame, flip, cb) {
        var f = cc.spriteFrameCache.getSpriteFrame(frame), r = f ? f.getOriginalSize() : cc.size(120, 120);
        var b = SSArt.imageButton(frame, Math.max(r.width, r.height), cb);
        if (flip) b.getChildren()[0].setFlippedX(true);
        return b;
    }

    function levels(host, onPick) {
        var pr = SSSave.get(), PER = 20, L = LV[SSArt.theme] || LV.noel, AY = SSArt.T.ui.tileAy;
        var maxShown = Math.max(SSDefs.LEVELS, pr.level);
        var page = Math.floor((Math.min(pr.level, maxShown) - 1) / PER);
        var pages = Math.ceil(maxShown / PER);
        var p = popup(host, { w: 920, h: L.h, y: host.HH / 2 + L.y, title: SSText.UI.levels, titleFrame: 'lv_title',
                              bg: SSArt.levelPanel });
        var w = p.w, grid = new cc.Node();
        p.panel.addChild(grid, 3);

        function cell(n) {
            var open = n <= pr.level, now = n === pr.level, st = open ? (now ? 'now' : 'done') : 'lock';
            var f = cc.spriteFrameCache.getSpriteFrame('lv_' + st), S = f ? f.getOriginalSize().width : 160, node;
            if (open) {
                node = SSArt.imageButton('lv_' + st, S, (function (nn) {
                    return function () { if (!p.closed) p.close(function () { onPick(nn); }); };
                })(n));
            } else {
                node = new cc.Node();
                node.setContentSize(cc.size(S, S));
                node.setAnchorPoint(0.5, 0.5);
                node.addChild(SSArt.sprite('lv_lock'));
            }
            var tile = node.getChildren()[0];
            tile.setAnchorPoint(0.5, AY[open ? (now ? 1 : 0) : 2]);
            tile.setPosition(S / 2, S / 2);
            if (now) {
                var glow = SSArt.fx('fx_glow');
                glow.setScale(S * 1.7 / Math.max(1, glow.getContentSize().width));
                glow.setPosition(S / 2, S / 2);
                glow.setColor(cc.color(255, 190, 70));
                glow.setOpacity(150);
                node.addChild(glow, -1);
                glow.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.7, 230), cc.fadeTo(0.7, 120))));
                tile.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.6, 1.05), cc.scaleTo(0.6, 1))));
            }
            var num = lvText(String(n), open ? 'd' : 'k');
            num.setPosition(S / 2, S / 2 + (open ? L.num : L.numK));
            node.addChild(num, 2);
            if (!open) {
                var lk = icon(SSArt.has(L.lock[0]) ? L.lock[0] : 'ic_lock', L.lock[1]);
                lk.setPosition(S / 2, S / 2 + L.lock[2]);
                node.addChild(lk, 3);
            }
            var stars = pr.stars[n] || 0;
            for (var s = 0; s < stars; s++) {
                var si = icon('ic_star', L.star[0]);
                si.setPosition(S / 2 + (s - (stars - 1) / 2) * L.star[1], S / 2 + L.star[2]);
                node.addChild(si, 3);
            }
            return node;
        }

        var pill = SSArt.sprite('lv_pill');
        pill.setPosition(w / 2, L.pill);
        p.panel.addChild(pill, 4);
        var pageNode = null;

        function draw() {
            grid.removeAllChildren(true);
            for (var i = 0; i < PER; i++) {
                var n = page * PER + i + 1;
                if (n > maxShown) break;
                var c = cell(n);
                c.setPosition(w / 2 + ((i % 4) - 1.5) * L.col, L.top - Math.floor(i / 4) * L.row);
                grid.addChild(c);
            }
            if (pageNode) pageNode.removeFromParent(true);
            pageNode = lvText((page + 1) + '/' + pages, 'p');
            pageNode.setPosition(w / 2, L.page);
            p.panel.addChild(pageNode, 5);
        }
        draw();
        var prev = lvButton('lv_arrow', false, function () { if (page > 0) { page--; draw(); } });
        prev.setPosition(w / 2 - L.nav[0], L.nav[1]);
        p.panel.addChild(prev, 5);
        var next = lvButton('lv_arrow', true, function () { if (page < pages - 1) { page++; draw(); } });
        next.setPosition(w / 2 + L.nav[0], L.nav[1]);
        p.panel.addChild(next, 5);
        if (L.sprig && SSArt.has('lv_sprig')) {
            [-1, 1].forEach(function (sd) {
                var sp = SSArt.sprite('lv_sprig');
                if (sd > 0) sp.setFlippedX(true);
                sp.setPosition(w / 2 + sd * L.sprig[0], L.sprig[1]);
                p.panel.addChild(sp, 4);
            });
        }
        var cb = lvButton('lv_close', false, function () { if (!p.closed) p.close(); });
        cb.setPosition(L.close[0], L.close[1]);
        p.panel.addChild(cb, 6);
        p.back = function () { p.close(); };
        return p;
    }

    /**
     * Bảng cheat (chỉ gói test — SSLobby.cheatOn): cộng vàng, chọn theme theo lịch / Halloween / Noel (nút xanh = đang
     * chọn; dòng "theo lịch" ghi luôn hôm nay ra theme nào). h = { goldN, gold(), theme(pick) }: bấm gì cũng đóng bảng
     * trước (vàng: số xu sảnh nhảy + toast thấy rõ, không bị lớp tối che; theme: sảnh dựng lại).
     */
    function cheat(host, h) {
        var pr = SSSave.get(), pick = SSArt.THEMES[pr.theme] ? pr.theme : 'auto', N = SSText.THEME_NAMES;
        var p = popup(host, { w: 820, h: 1120, title: SSText.UI.cheat });
        var w = p.w, y = p.h - 250;
        p.back = function () { p.close(); };
        addBtn(p, 'orange', w / 2, y, 560, 140, '+' + h.goldN + ' ' + SSText.UI.gold, 56, function () { p.close(h.gold); },
               { icon: 'ic_coin', iconSize: 70 });
        var now = SSArt.label(SSText.UI.cheatTheme + ': ' + N[SSArt.theme], 48, { color: pal().body });
        now.setPosition(w / 2, y - 150);
        p.panel.addChild(now, 3);
        [['auto', SSText.UI.cheatAuto + ' (' + N[SSArt.seasonTheme()] + ')'], ['halloween', N.halloween], ['noel', N.noel]]
            .forEach(function (o, i) {
                addBtn(p, o[0] === pick ? 'green' : 'purple', w / 2, y - 270 - i * 150, 600, 130, o[1], 48, function () {
                    p.close(function () { h.theme(o[0]); });
                });
            });
        addBtn(p, 'gray', w / 2, 110, 400, 110, SSText.UI.close, 50, p.back);
        return p;
    }

    return { popup: popup, addBtn: addBtn, icon: icon, toast: toast, introCards: introCards, pause: pause, win: win,
             lose: lose, revive: revive, buy: buy, levels: levels, cheat: cheat };
})();
