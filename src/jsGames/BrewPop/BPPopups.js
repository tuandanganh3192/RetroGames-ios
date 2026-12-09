// FILE: src/jsGames/BrewPop/BPPopups.js
/**
 * Popup Brew Pop! theo mockup anh duyệt 12/11 (m4_* / m5_*): khung = tấm tách iso (bảng gỗ + ruy băng rỗng, f_*), mảnh +
 * chữ đặt theo BPUiLayout (đo trên chính mockup). Hàng lặp (thẻ dụng cụ, hàng quà, ô 7 ngày) lấy chữ / nút đo ở hàng mẫu
 * rồi dời theo độ lệch tâm hàng.
 *
 * host: BPLobby hoặc BPBoard (stage, HH, _popups). Popup nào cũng hiện lần lượt từng khối (BPUi.reveal) + lấp lánh.
 */
var BPPopups = (function () {
    var OX = 540, OY = 810;

    function A(key) { return BPUi.at(key); }
    /** Cỡ frame (px) của mảnh bất kỳ atlas nào (BPArt.size chỉ biết atlas bàn chơi BPLayout). */
    function fsize(name) { var c = BPArt.sprite(name).getContentSize(); return { w: c.width, h: c.height }; }
    function off(key, ref) { var a = A(key), b = A(ref); return [a[0] - b[0], a[1] - b[1]]; }

    /** Popup chuẩn: khung f_<frame> + tiêu đề trên ruy băng; trả p có put / text / btn / close X. */
    function open(host, frame, title, o) {
        o = o || {};
        var p = BPUi.popup(host, o);
        var f = BPUi.piece('f_' + frame, OX, OY);
        p.add(f, 0);
        p.frame = f;
        p.items = [];
        p.put = function (key, z, dx, dy) {
            var s = BPUi.piece(key, OX - (dx || 0), OY - (dy || 0));
            p.add(s, z || 2);
            p.items.push(s);
            return s;
        };
        p.text = function (key, str, extra, z) {
            var l = BPUi.mtext(key, str, OX, OY, extra);
            p.add(l, z || 4);
            p.items.push(l);
            return l;
        };
        /** Nút: mảnh `key` (dời dx, dy) + nhãn chữ `tkey` (dời theo cùng độ lệch) + icon [mảnh, ...]. */
        p.btn = function (key, cb, tkey, str, icons, dx, dy, z) {
            dx = dx || 0; dy = dy || 0;
            var b = BPUi.pieceButton(key, OX - dx, OY - dy);
            p.add(b, z || 3);
            var bx = b.getPositionX(), by = b.getPositionY(), i;
            for (i = 0; icons && i < icons.length; i++) {
                var ic = BPUi.piece(icons[i], OX - dx + bx, OY - dy + by);
                b.addChild(ic, 1);
            }
            if (tkey) {
                var l = BPUi.mtext(tkey, str, OX - dx + bx, OY - dy + by);
                b.addChild(l, 2);
                b._lab = l;
            }
            BPUi.button(p.zone, b, cb);
            p.items.push(b);
            return b;
        };
        if (title) p.title = p.text(o.titleKey || (frame + '_title'), title, { maxW: o.titleW || 600, grow: o.titleGrow }, 5);
        if (o.x) {
            var xb = p.btn(o.x, function () { if (o.onClose) o.onClose(); else p.close(); }, null, null, null, 0, 0, 6);
            xb._pad = 18;
            p.xb = xb;
        }
        return p;
    }

    /** Bung lần lượt các khối của popup (sau khi khung bung). */
    function show(p, list, t0) { BPUi.reveal(list || p.items, t0 === undefined ? 0.18 : t0, 0.06); }

    /** Xu / gem bay từ (x, y) popup về thanh trên (sảnh) — chỉ hiệu ứng. */
    function burst(p, x, y) { BPUi.sparkle(p.body, x - OX, y - OY, 70, 8, { z: 30, size: 0.7 }); }

    /** Quà bay về ví sảnh (host._reward) từ chỗ key của popup p (anh 16/11 "nhận quà có hiệu ứng, quà bay"); host không có
     *  ví (bàn chơi): bay về o.to (viên gem popup dưới) hoặc bật tại chỗ + "+N", trên mọi popup (z 900). */
    function gift(host, r, p, key, o) {
        var a = A(key), wp = p.body.convertToWorldSpace(cc.p(a[0] - OX, a[1] - OY));
        if (host._reward) { host._reward(r, wp, o); return; }
        if (!host._giftL || !host._giftL.getParent()) { host._giftL = new cc.Node(); host.stage.addChild(host._giftL, 900); }
        var L = host._giftL, q = L.convertToNodeSpace(wp), to = o && o.to ? L.convertToNodeSpace(o.to) : null;
        function plus(n) { var at = to || cc.p(q.x, q.y + 150); BPUi.floatText(L, at.x, at.y - (to ? 70 : 0), '+' + BPUi.fmt(n), { size: 52 }); }
        if (r.gems) BPUi.rewardFly(L, BPUiLayout.at.ic_gem_s[4], q, to, to ? 5 : 3, { big: r.gems >= 100, k1: 0.45,
            each: function () { BPSound.play('gem'); }, done: function () { plus(r.gems); } });
        if (r.coins) BPUi.rewardFly(L, 'fx_coin', q, to, to ? 5 : 3, { done: function () { plus(r.coins); } });
    }

    /** Tiêu n gem; thiếu thì viên gem của popup (nếu có) rung đỏ + popup NOT ENOUGH GEMS (xem QC lấy gem). */
    function needGems(host, n, p) {
        if (BPSave.spendGems(n)) { if (p && p.gemBar) p.gemBar.sync(true); return true; }
        if (p && p.gemBar) p.gemBar.nudge();
        noGems(host, n, p);
        return false;
    }

    /**
     * Hàng [icon | chữ | icon] căn giữa MẶT nút b (gốc = tâm nút): tâm mặt so với tâm khung = BPUiLayout.face[khung nút]
     * (bp_ui7 đo trên ảnh nút, gờ dưới làm mặt nhô lên), thiếu thì FACE_DY. Chữ đặt TÂM CHỮ HOA lên đường giữa hàng
     * (tâm hộp nhãn thấp hơn 0,033 cỡ — bp-text-audit 14/11: số trên nút giá / +100 cao 6..10 px).
     * parts = [{ f: frame, h: cao px } | { t: nhãn olabel }]; cả hàng thu cho lọt maxW. Đổi chữ nhãn bằng BPUi.retext
     * thì hàng xếp lại (đồng hồ chờ 23:56:21 hẹp hơn 00:00:00 lúc dựng — trước lệch trái 7 px).
     */
    function iconRow(b, parts, gap, maxW) {
        var nodes = [], txt = [], i;
        var row = new cc.Node();
        for (i = 0; i < parts.length; i++) {
            var q = parts[i], n;
            if (q.f) {
                n = BPArt.sprite(q.f);
                var cs = n.getContentSize();
                n.setScale(q.h / Math.max(1, cs.height));
                n._ww = cs.width * q.h / Math.max(1, cs.height);
            } else {
                n = q.t;
                n._onText = lay;
            }
            nodes.push(n);
            txt.push(!q.f);
            row.addChild(n);
        }
        function lay() {
            var w = 0, x, j;
            for (j = 0; j < nodes.length; j++) {
                if (txt[j]) nodes[j]._ww = nodes[j]._w() * nodes[j].getScale();
                w += nodes[j]._ww;
            }
            w += gap * (nodes.length - 1);
            x = -w / 2;
            for (j = 0; j < nodes.length; j++) {
                nodes[j].setPosition(x + nodes[j]._ww / 2, nodes[j]._fs ? -BPUi.CAP_DY * nodes[j]._fs * nodes[j].getScale() : 0);
                x += nodes[j]._ww + gap;
            }
            row.setScale(maxW && w > maxW ? maxW / w : 1);
        }
        lay();
        var FD = BPUiLayout.face, fd = (FD && b._frame && FD[b._frame] !== undefined) ? FD[b._frame] : FACE_DY;
        row.setPosition(0, fd);
        b.addChild(row, 2);
        return row;
    }
    var FACE_DY = 4;

    /**
     * NOT ENOUGH GEMS (kit7, anh 13/11 khuya "popup leave vừa bé vừa xấu" — cùng bộ khung pop_nogem: rương gần rỗng vẽ
     * sẵn): tiêu đề trên ruy băng, 2 dòng chữ dưới hình, nút xanh [TV] +100 [gem] = xem QC (NEED_AD.max lượt / ngày), nút
     * đỏ SHOP (sảnh: sang tab Shop) / LATER (trong bàn). QC xong: cộng gem, viên gem popup gọi đếm lên, thanh trên cập nhật.
     */
    function noGems(host, n, from) {
        var U = BPText.ui, have = BPSave.get().gems, left = BPMeta.needAdsLeft(), lobby = !!host.show;
        var p = open(host, 'ng', U.noGemsTitle, { titleKey: 'ng_title', x: 'ng_x' });
        var Tm = BPUiLayout.text.ng_msg || { size: 54 };
        p.text('ng_msg', U.needMore(BPUi.fmt(Math.max(1, n - have))), { dy: NG.line / 2 });
        var m2 = p.text('ng_msg', left > 0 ? U.watchFor : U.noMoreVideos, { dy: -NG.line / 2 });
        m2.setScale(m2.getScale() * NG.msg2K);
        var ok = p.btn('ng_ok', function () {
            if (BPMeta.needAdsLeft() <= 0) { BPUi.toast(host, U.noMoreVideos); return; }
            BPUi.watchAd(host, 'need_gems', function () {
                BPMeta.claimNeedAd();
                BPSound.play('gem');
                var a = A('ng_ok');
                burst(p, a[0], a[1]);
                gift(host, { gems: BPMeta.NEED_AD.gems }, p, 'ng_ok',
                     from && from.gemBar ? { to: from.gemBar.convertToWorldSpace(cc.p(0, 0)) } : null);
                if (from && from.gemBar) from.gemBar.sync(true);
                refreshHost(host);
                p.close();
            });
        });
        var Tk = BPUiLayout.text.ng_ok_t || { size: 58 };
        iconRow(ok, [{ f: 'ic_vid', h: NG.vidH }, { t: BPUi.olabel('+' + BPMeta.NEED_AD.gems, Tk.size, { edge: [20, 92, 24] }) },
                     { f: BPUiLayout.at.ic_gem_s[4], h: NG.gemH }], NG.gap, NG.rowW);
        if (left <= 0) { ok.setCascadeOpacityEnabled(true); ok.setOpacity(140); }
        p.btn('ng_no', function () {
            if (lobby) p.close(function () { if (host._popups) while (host._popups.length) host._popups[0].close(); host.show('shop'); });
            else p.close();
        }, 'ng_no_t', lobby ? U.shop : U.later);
        show(p);
        return p;
    }
    // 2 dòng chữ cách NG.line px (dòng 2 thu msg2K); nút QC: TV cao vidH, gem cao gemH, khe gap, cả hàng <= rowW px
    // vidH: icon video kit11 (16/11, không râu / chân: cả hình là thân, thấp hơn TV cũ 70 ~1/3)
    var NG = { line: 64, msg2K: 0.78, vidH: 50, gemH: 54, coinH: 58, gap: 10, rowW: 250 };

    /**
     * GET COINS / NEED COINS (anh 14/11: "click dấu cộng ô xu dẫn tới shop nhưng shop không bán xu, có thể mua xu
     * bằng kim cương tím hoặc dẫn đến chỗ kiếm xu"): khung kit7 pop_nocoin (túi xu gần rỗng vẽ sẵn, cùng bộ NOT ENOUGH
     * GEMS). n > 0 = thiếu xu lúc nâng / xây (tiêu đề ngắn NEED COINS — anh chê tiêu đề dài, dòng 1 thiếu bao nhiêu), n = 0 = dấu "+" ô xu
     * sảnh (GET COINS, dòng 1 nhắc phục vụ khách kiếm xu). Dòng 2 ghi giá đổi gem. Nút xanh [TV] +COIN_AD.coins [xu] =
     * xem QC (COIN_AD.max lượt / ngày), nút tím [gem] GEM_TRADE.gems = đổi lấy GEM_TRADE.coins xu (thiếu gem -> NOT ENOUGH
     * GEMS chồng lên). Được xu: xu bung, thanh trên cập nhật, onGot() (popup nâng cấp dựng lại tab -> nút giá sáng lên).
     */
    function noCoins(host, n, onGot) {
        var U = BPText.ui, have = BPSave.get().coins, left = BPMeta.coinAdsLeft(), TR = BPMeta.GEM_TRADE;
        var need = n > 0 ? Math.max(1, n - have) : 0;
        var p = open(host, 'nc', need ? U.noCoinsTitle : U.getCoinsTitle, { titleKey: 'nc_title', x: 'nc_x' });
        p.text('nc_msg', need ? U.needCoins(BPUi.fmt(need)) : U.earnCoins, { dy: NG.line / 2 });
        var m2 = p.text('nc_msg', U.tradeGems(BPUi.fmt(TR.gems), BPUi.fmt(TR.coins)), { dy: -NG.line / 2 });
        m2.setScale(m2.getScale() * NG.msg2K);
        function got(key, r) {
            BPSound.play('coins');
            var a = A(key);
            burst(p, a[0], a[1]);
            gift(host, r, p, key);
            refreshHost(host);
            p.close(function () { if (onGot) onGot(); });
        }
        var ok = p.btn('nc_ok', function () {
            if (BPMeta.coinAdsLeft() <= 0) { BPUi.toast(host, U.noMoreVideos); return; }
            BPUi.watchAd(host, 'need_coins', function () { BPMeta.claimCoinAd(); got('nc_ok', { coins: BPMeta.COIN_AD.coins }); });
        });
        var Tk = BPUiLayout.text.nc_ok_t || BPUiLayout.text.ng_ok_t || { size: 58 };
        var rOk = iconRow(ok, [{ f: 'ic_vid', h: NG.vidH }, { t: BPUi.olabel('+' + BPMeta.COIN_AD.coins, Tk.size, { edge: [20, 92, 24] }) },
                     { f: 'fx_coin', h: NG.coinH }], NG.gap, NG.rowW);
        if (left <= 0) { ok.setCascadeOpacityEnabled(true); ok.setOpacity(140); }
        var buy = p.btn('nc_no', function () {
            if (!needGems(host, TR.gems)) return;
            BPSave.grant({ coins: TR.coins });
            got('nc_no', { coins: TR.coins });
        });
        var rB = iconRow(buy, [{ f: BPUiLayout.at.ic_gem_s[4], h: NG.gemH },
                      { t: BPUi.olabel(BPUi.fmt(TR.gems), Tk.size, { edge: [74, 16, 112] }) }], NG.gap, NG.rowW);
        // hai nút CÙNG cỡ chữ (anh 24/11 "text 300 bên kim cương to và lệch so với text button bên cạnh"): hàng xanh dài hơn bị
        // thu cho lọt rowW, hàng tím không -> thu cả hai theo hệ số nhỏ hơn
        var kR = Math.min(rOk.getScale(), rB.getScale());
        rOk.setScale(kR); rB.setScale(kR);
        show(p);
        return p;
    }

    /**
     * Viên kim cương đang có trên popup tiêu gem trong bàn chơi (anh 13/11: "mua booster bằng kim cương tím nhưng ko biết
     * số kim cương đang có"): mảnh pill_gem + số gem_n của thanh trên sảnh (giữ đúng chỗ chữ trong viên), đặt giữa ngang
     * ngay dưới HUD. Chạm viên / dấu "+" = xem QC lấy gem như ô gem miễn phí ở Shop (chung lượt QC trong ngày).
     */
    function gemBar(p) {
        var P = BPSave.get(), host = p.host, pa = A('pill_gem'), node = new cc.Node();
        var pill = BPUi.piece('pill_gem', pa[0], pa[1]);
        node.addChild(pill, 0);
        var t = BPUi.mtext('gem_n', BPUi.fmt(P.gems), pa[0], pa[1]);
        node.addChild(t, 1);
        // ngay dưới HUD (toạ độ màn host.HH - hud - 52) đổi về toạ độ thân popup (tâm PA.cy, thu PA.k)
        var k = 1.25, yW = host.HH - (BPLayout.bg.hudH || 101) - 52;
        function place(PA) { node.setPosition(0, (yW - PA.cy) / PA.k); }
        node.setScale(k);
        place(BPUi.popArea(host));
        var prevFit = p.onFit;
        p.onFit = function (PA) { if (prevFit) prevFit(PA); place(PA); };
        p.add(node, 40);
        var shown = P.gems;
        BPUi.button(p.zone, pill, function () {
            if (BPMeta.shopAdsLeft() <= 0) { BPUi.toast(host, BPText.ui.noFreeGems); return; }
            BPUi.watchAd(host, 'shop_gems', function () {
                BPSave.get().shopAds.n++;
                BPSave.grant({ gems: BPMeta.SHOP_AD_GEMS });
                BPSound.play('gem');
                node.sync(true);
            });
        });
        /** Số trên viên chạy tới số gem hiện có (anim = đếm dần + nảy). */
        node.sync = function (anim) {
            var to = BPSave.get().gems, from = shown;
            shown = to;
            if (!anim || from === to) { t.setString(BPUi.fmt(to)); return; }
            var n = 0, steps = 12;
            node.stopActionByTag(61);
            var a = cc.repeat(cc.sequence(cc.delayTime(0.025), cc.callFunc(function () {
                n++;
                t.setString(BPUi.fmt(Math.round(from + (to - from) * n / steps)));
            })), steps);
            a.setTag(61);
            node.runAction(a);
            node.stopActionByTag(62);
            var b = cc.sequence(cc.scaleTo(0.1, k * 1.12), cc.scaleTo(0.14, k));
            b.setTag(62);
            node.runAction(b);
        };
        /** Thiếu gem: viên rung ngang + chớp đỏ. */
        node.nudge = function () {
            node.stopActionByTag(63);
            var a = cc.sequence(cc.moveBy(0.05, 12, 0), cc.moveBy(0.1, -24, 0), cc.moveBy(0.1, 24, 0), cc.moveBy(0.05, -12, 0));
            a.setTag(63);
            node.runAction(a);
            pill.stopAllActions();
            pill.runAction(cc.sequence(cc.tintTo(0.08, 255, 120, 120), cc.tintTo(0.3, 255, 255, 255)));
            BPSound.play('warn');
        };
        p.gemBar = node;
        return node;
    }

    function refreshHost(host) { if (host.refresh) host.refresh(); }

    /* ── Rời game về menu portal (anh 13/11 tối: "chưa có button về menu game (cần có popup confirm)") ────────── */

    /**
     * Popup rời game (kit7 pop_leave, anh 13/11 khuya "Popup leave vừa bé vừa xấu, nhờ codex vẽ lại"): khung rộng như
     * popup Settings, cửa quán + mũ phù thuỷ vẽ sẵn, tiêu đề EXIT GAME trên ruy băng, 2 dòng hỏi trắng viền tím (luật: không
     * chữ nâu trên nền sáng) giữa hình và 2 nút, nút xanh STAY / đỏ EXIT rời (bấm nhún). Back / X / STAY = ở lại.
     */
    function confirmExit(host, onExit) {
        var U = BPText.ui;
        var p = open(host, 'lv', U.exitTitle, { titleKey: 'lv_title', x: 'lv_x' });
        p.text('lv_msg', U.exitMsg[0], { dy: NG.line / 2 });
        var m2 = p.text('lv_msg', U.exitMsg[1], { dy: -NG.line / 2 });
        m2.setScale(m2.getScale() * NG.msg2K);
        p.btn('lv_ok', function () { p.close(); }, 'lv_ok_t', U.stay);
        p.exitBtn = p.btn('lv_no', function () { p.close(onExit); }, 'lv_no_t', U.exit);
        show(p);
        return p;
    }

    /* ── Tạm dừng / cài đặt (m5_pause_t) ─────────────────────────────────────────────────────────────────── */

    function pause(host, o) {
        o = o || {};
        var U = BPText.ui;
        var p = open(host, 'pause', o.onQuit ? U.paused : U.settings, { titleKey: 'pause_title', x: 'pause_x',
                                                                         onClose: function () { done(); } });
        function done() { p.close(o.onResume); }
        setRows(p);
        p.btn('btn_resume', done, 'btn_resume', U.resume);
        p.auto = done;
        if (o.onQuit) {
            p.btn('btn_quit', function () { p.close(o.onQuit); }, 'btn_quit', U.quit, ['ic_broken_s']);
            var qb = p.items[p.items.length - 1];
            var qn = BPUi.mtext('quit_n', '-1', OX + qb.getPositionX(), OY + qb.getPositionY());
            qb.addChild(qn, 2);
            // cheat (chỉ gói test): WIN / LOSE / +BOOST dưới khung
            if (typeof BPCheat !== 'undefined') BPCheat.pauseRow(p, host, function (then) { p.close(function () { if (o.onResume) o.onResume(); then(); }); });
        }
        // không bung lần lượt từng khối (anh 24/11 "bỏ action hiện từng phần tử trong popup level và paused")
        return p;
    }

    /** 3 dòng Nhạc / Tiếng / Rung (mockup m5_pause_t: row_s0..2, icon, chữ, công tắc) — dùng chung Pause + Settings. */
    function setRows(p) {
        var S = BPSave.get().set, U = BPText.ui;
        var rows = [['music', 'ic_music', U.music], ['sound', 'ic_sound', U.sound], ['vib', 'ic_vib', U.vib]];
        var r0 = A('row_s0');
        for (var i = 0; i < rows.length; i++) {
            (function (R, k) {
                var d = off('row_s' + k, 'row_s0');
                p.put('row_s' + k, 1);
                p.put(R[1], 2);
                p.text(k === 2 ? 'set_vib' : 'set_music', R[2], { dy: k === 2 ? 0 : d[1] });
                var sw = new cc.Node();
                var sp = A('sw_s0');
                sw.setPosition(sp[0] - OX, sp[1] + d[1] - OY);
                var on = BPArt.sprite('ui_sw_on'), offS = BPArt.sprite('ui_sw_off');
                sw.addChild(on); sw.addChild(offS);
                var cs = on.getContentSize();
                sw._size = cc.size(cs.width, cs.height);
                function sync() { on.setVisible(!!S[R[0]]); offS.setVisible(!S[R[0]]); }
                sync();
                p.add(sw, 3);
                p.items.push(sw);
                BPUi.button(p.zone, sw, function () {
                    S[R[0]] = S[R[0]] ? 0 : 1;
                    BPSave.flush();
                    BPSound.applySettings();
                    sync();
                });
            })(rows[i], i);
        }
    }

    /**
     * Cài đặt ở sảnh (anh 13/11 khuya "setting thừa nút resume ko cần thiết, bỏ đi và bảo codex vẽ lại cho vừa hơn"):
     * khung kit7 f_set thấp vừa 3 dòng (bp_ui7: ruột gỗ ôm đúng 3 dòng của mockup pause), chỉ có X / phím back để đóng.
     */
    function settings(host) {
        if (!BPUiLayout.at.f_set) return pause(host, {});
        var p = open(host, 'set', BPText.ui.settings, { titleKey: 'set_title', x: 'set_x' });
        setRows(p);
        p.auto = function () { p.close(); };
        // không bung lần lượt từng nút (anh 24/11 "setting lobby bỏ action hiện từng nút đi"), như pause: cả khung hiện một lần
        return p;
    }

    function noLives(host, onLife) {
        var U = BPText.ui;
        var p = open(host, 'lives', U.noLives, { titleKey: 'lives_title', x: 'lives_x' });
        // ngáp -> ngủ thở ra / hít vào (bóng ngủ) x3
        BPUi.flip(p.put('witch_sleep', 2), 'witch_sleep', [[0, 1.2], [1, 1.1], [2, 1.1], [1, 1.1], [2, 1.1], [1, 1.1], [2, 1.1]]);
        p.put('heart_grey', 2);
        var n = p.text('lives_n', String(BPSave.get().lives));
        var t = p.text('lives_next', U.nextLife('30:00'));
        function tick() {
            var P = BPSave.get();
            BPSave.regen();
            n.setString(String(P.lives));
            t.setString(P.lives >= BPSave.LIFE_MAX ? BPText.ui.full : U.nextLife(BPUi.clock(BPSave.nextLifeSec())));
        }
        tick();
        t.runAction(cc.repeatForever(cc.sequence(cc.delayTime(1), cc.callFunc(tick))));
        function got() { refreshHost(host); p.close(onLife); }
        p.btn('btn_life_ad', function () {
            BPUi.watchAd(host, 'life', function () { BPSave.addLives(1); got(); });
        }, 'btn_life_ad', '+1', ['ic_video_l', 'ic_heart_a']);
        // nút gem = đầy tim: chỉ [gem] giá, giữa mặt nút (anh 24/11 "button đỏ hiện cả kim cương và trái tim khó hiểu")
        var bg = p.btn('btn_life_gem', function () {
            if (!needGems(host, BPMeta.LIFE_REFILL)) return;
            BPSave.addLives(BPSave.LIFE_MAX);
            got();
        });
        // kim cương cao bằng trái tim nút xem quảng cáo bên cạnh (anh 24/11 "icon kim cương bé quá": cỡ mockup cũ 0,576 = 49 px,
        // chỉ 67 % trái tim 75 px)
        var Tg = BPUiLayout.text.btn_life_gem || { size: 81, edge: [47, 3, 82] }, Ig = BPUiLayout.at.ic_gem_l;
        var Ih = BPUiLayout.at.ic_heart_a, gh = Ih ? fsize(Ih[4]).h * Ih[3] : (Ig ? fsize(Ig[4]).h * Ig[3] : 49);
        iconRow(bg, [{ f: Ig ? Ig[4] : 'ic_gem', h: gh },
                     { t: BPUi.olabel(String(BPMeta.LIFE_REFILL), Tg.size, { edge: Tg.edge, ew: Tg.ew }) }], 16, 300);
        p.auto = function () { BPSave.addLives(BPSave.LIFE_MAX); got(); };
        show(p);
        return p;
    }

    /* ── Quà ngày (m4_daily_t) ───────────────────────────────────────────────────────────────────────────── */

    function rewardIcon(r, row) {
        if (r.inf) return 'ic_inf_d';
        if (r.gems >= 200) return 'gems_d4';
        if (r.gems >= 150) return 'gems_d2';
        return 'gems_d0';
    }
    function rewardText(r) { return r.inf ? r.inf + 'm' : String(r.gems || ''); }

    function daily(host) {
        var U = BPText.ui;
        var p = open(host, 'daily', U.daily, { titleKey: 'daily_title', x: 'daily_x' });
        var D = BPMeta.dailyState();
        var list = [BPMeta.dailyFree()].concat(BPMeta.DAILY_ADS);
        var row0 = A('row_d0'), row1 = A('row_d1');
        p.rows = [];
        function build() {
            for (var j = 0; j < p.rows.length; j++) for (var q = 0; q < p.rows[j].length; q++) p.rows[j][q].removeFromParent(true);
            p.zone._btns = p.zone._btns.filter(function (b) { return !b._row; });
            p.rows = [];
            for (var i = 0; i < list.length; i++) {
                (function (k) {
                    var R = [], d = off('row_d' + k, k === 0 ? 'row_d0' : 'row_d1');
                    var dy0 = A('row_d' + k)[1] - row0[1];
                    var claimed = k === 0 ? !!D.free : (k - 1) < D.ads;
                    var next = k === 0 ? !D.free : (k - 1) === D.ads;
                    var r = list[k];
                    // ô 0 đã nhận = khung thường (row_d1) dời về chỗ ô 0. KHÔNG dựng rồi gỡ: node đã gỡ còn trong p.items ->
                    // reveal() gọi hàm native trên nó, JSB ném "Invalid Native Object", các khối sau không bung (anh 13/11
                    // khuya: "khi đã nhận quà, mở gui thì nút tick xuất hiện chơ vơ, sau đó các ui khác mới hiện ra")
                    if (k === 0 && claimed) R.push(p.put('row_d1', 1, 0, row0[1] - row1[1]));
                    else R.push(p.put(k === 0 ? 'row_d0' : 'row_d' + k, 1));
                    var ic = p.put(rewardIcon(r), 2, 0, dy0 - (A(rewardIcon(r))[1] - row0[1]));
                    R.push(ic);
                    // số giữa phần trống giữa icon quà và nút / dấu tick (bp_ui7._fit_daily: tâm x theo từng loại icon)
                    var tk = k === 0 ? 'daily_amt' : 'daily_amt1', TK = BPUiLayout.text[tk] || {};
                    var ax = TK.ax && TK.ax[rewardIcon(r) + (claimed ? '|ck' : '')];
                    var ady = k === 0 ? (claimed ? TK.ckdy || 0 : 0) : d[1];      // dòng 0 đã nhận = khung row_d1
                    R.push(p.text(tk, rewardText(r), { dy: ady, dx: ax !== undefined ? ax - TK.x : 0 }));
                    if (claimed) {
                        var ck = BPArt.sprite('ic_check');
                        var cp = A(k === 0 ? 'btn_claim_s' : 'btn_vid_d1');
                        ck.setPosition(cp[0] - OX, cp[1] + (k === 0 ? 0 : d[1]) - OY);
                        p.add(ck, 3);
                        R.push(ck);
                        p.items.push(ck);             // bung cùng lượt (anh 13/11 khuya: tick hiện chơ vơ trước)
                    } else if (k === 0) {
                        var b0 = p.btn('btn_claim_s', function () { claim(0); }, 'btn_claim_s', U.claim);
                        b0._row = 1; R.push(b0);
                    } else {
                        var b = p.btn('btn_vid_d1', function () { claim(k); }, null, null, null, 0, d[1]);
                        blankVid(b, 'btn_vblank_s', [{ f: 'ic_vid', h: SHOPV.dH }]);    // icon video kit11 giữa nút trơn
                        b._row = 1; R.push(b);
                        if (!next) { b.setOpacity(150); b.setCascadeOpacityEnabled(true); b.setEnabled(false); }
                        if (!next) R.push(p.put('lock_d2', 3, 0, dy0 - (A('lock_d2')[1] - row0[1])));
                    }
                    p.rows.push(R);
                })(i);
            }
        }
        function claim(k) {
            var r = list[k];
            function give() {
                BPSave.grant(r);
                if (k === 0) D.free = 1; else D.ads++;
                BPSave.flush();
                BPSound.play('gem');
                var rp = A('row_d' + k);
                burst(p, rp[0], rp[1]);
                gift(host, r, p, 'row_d' + k);
                refreshHost(host);
                build();
            }
            if (k === 0) give();
            else BPUi.watchAd(host, 'daily' + k, give);
        }
        build();
        p.put('pill_reset', 2);
        var rs = p.text('daily_reset', U.resets('00:00:00'));
        // anh 15/11 "text reset vẫn hơi thấp với slot nền": khối chữ đúng tâm mặt tím (đo harness: chữ 47..72, mặt 39..80)
        // nhưng bóng đổ dưới chữ + viền tối mép trên mặt làm chữ trông thấp -> nâng RESET_UP px
        rs.setPositionY(rs.getPositionY() + RESET_UP);
        function tick() {
            var now = new Date(), mid = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
            BPUi.retext(rs, U.resets(BPUi.clock((mid - now) / 1000)));
        }
        tick();
        rs.runAction(cc.repeatForever(cc.sequence(cc.delayTime(1), cc.callFunc(tick))));
        show(p);
        return p;
    }

    var RESET_UP = 3;

    /* ── Điểm danh 7 ngày (m5_login7_t) ──────────────────────────────────────────────────────────────────── */

    function login7(host) {
        var U = BPText.ui, L = BPSave.get().login;
        var p = open(host, 'login', U.login, { titleKey: 'login_title', x: 'login_x' });
        var cards = [], G7 = grid7(p);
        function build() {
            // vùng chạm ô cũ gỡ khỏi zone TRƯỚC khi nhả node ô (JSB: chạm vào node đã nhả = crash)
            p.zone._btns = p.zone._btns.filter(function (b) { return !b._c7; });
            for (var j = 0; j < cards.length; j++) cards[j].removeFromParent(true);
            cards = [];
            var can = BPMeta.loginClaimable();
            for (var i = 0; i < 7; i++) {
                var done = i < L.n, now = can && i === L.n;
                var key = 'c7_' + i, a = A(key);
                var node = new cc.Node();
                // hàng sau nằm TRÊN hàng trước (tab "Day N" của hàng sau gối lên đáy hàng trước); ô hôm nay chỉ nổi trên 2
                // ô cùng hàng (z +1) — trước 15/11 nổi trên hết, phập phồng che nửa tab "Day 5"
                var zRow = 2 + 2 * (i < 3 ? 0 : i < 6 ? 1 : 2);
                p.add(node, zRow);
                cards.push(node);
                // ô đã nhận: khung thường nhuộm xám (khung card7_done có dấu tích vẽ sẵn -> chồng tích engine thành 2 tích,
                // anh 15/11 "lỗi 2 dấu tích xanh đè lên nhau")
                var fr = i === 6 ? 'c7_6' : (now ? 'c7_1' : 'c7_2');
                var cs = BPUi.piece(fr, OX, OY);
                if (done && i < 6) cs.setColor(cc.color(L7.doneTint[0], L7.doneTint[1], L7.doneTint[2]));
                // chỗ c7_i = tâm ruột kem (bp_ui7 đo lưới mockup); khung từng kiểu lệch c7o_<khung> so với ruột
                var oo = BPUiLayout.at['c7o_' + BPUiLayout.at[fr][4]] || [0, 0];
                cs.setPosition(a[0] + oo[0] - OX, a[1] + oo[1] - OY);
                node.addChild(cs, 0);
                if (i === L.n) {
                    // chạm ô hôm nay = bấm CLAIM (anh 24/11 "thêm option có thể click vào slot để nhận thay vì chỉ ấn claim");
                    // đã nhận hôm nay thì chạm ô ngày mai báo quay lại mai như nút. Vùng chạm vô hình đúng khung ô, con của
                    // ô (theo cỡ phập phồng); nhún của zone rơi vào node vô hình, không giẫm nhịp phập phồng của ô
                    var hz = new cc.Node(), csz = cs.getContentSize();
                    hz.setPosition(cs.getPosition());
                    hz._size = cc.size(csz.width * cs.getScaleX(), csz.height * cs.getScaleY());
                    hz._c7 = 1;
                    node.addChild(hz, 9);
                    BPUi.button(p.zone, hz, function () { claim(); }, { pad: 1 });
                }
                var ref = i === 6 ? 'c7_6' : 'c7_2', d = off(key, ref);
                // nhãn ngày vào giữa tab tím của khung đang dùng (bp_ui7 đo c7t_<khung>, so với tâm ruột kem)
                var tt = i < 6 && BPUiLayout.at['c7t_' + BPUiLayout.at[fr][4]], Td = BPUiLayout.text.c7_day;
                var dl;
                if (tt) dl = BPUi.mtext('c7_day', U.loginDay(i + 1), Td.x - a[0] - tt[0] + OX, Td.y - a[1] - tt[1] + OY);
                else dl = BPUi.mtext(i === 6 ? 'c7_day7' : 'c7_day', U.loginDay(i + 1), OX - d[0], OY - d[1]);
                dl.setPositionY(dl.getPositionY() + (i === 6 ? L7.day7Up : L7.dayUp));
                node.addChild(dl, 3);
                var r = BPMeta.LOGIN7[i];
                if (i < 6) {
                    var ik = r.gems ? 'gems_7a' : ('bb_' + (r.pick ? 'pick' : r.shift ? 'shift' : 'auto') + '_s');
                    var ia = A(ik), base = A(r.gems ? 'c7_2' : (r.pick ? 'c7_1' : r.shift ? 'c7_3' : 'c7_5'));
                    var ic = BPUi.piece(ik, OX, OY);
                    // icon chạm số bên dưới (đo 15/11: vòng tròn booster đè "x1" ~18 px, đống gem ô đã nhận đè "50"):
                    // booster thu bbK + nhấc bbUp, gem ô đã nhận nhấc doneUp (tick che giữa icon)
                    var up = r.gems ? (done ? L7.doneUp : 0) : L7.bbUp;
                    ic.setPosition(a[0] + ia[0] - base[0] - OX, a[1] + ia[1] - base[1] - OY + up);
                    if (!r.gems) ic.setScale(ic.getScaleX() * L7.bbK, ic.getScaleY() * L7.bbK);
                    if (done) ic.setColor(cc.color(L7.doneIc[0], L7.doneIc[1], L7.doneIc[2]));
                    node.addChild(ic, 1);
                    // số cùng hàng chân với ô thường (bp-text-audit báo ô đã nhận "lệch +13,7" là đo nhầm: phần kem nó đo
                    // kéo xuống đáy ô, chỗ tab "Day 4" hàng dưới gối lên — hạ số theo đó thì tab che nửa số)
                    node.addChild(BPUi.mtext('c7_amt', r.gems ? String(r.gems) : 'x1', OX - d[0], OY - d[1]), 3);
                } else {
                    node.addChild(BPUi.piece('chest', OX, OY), 1);
                    var bb7 = BPUi.piece('bb_stack_s', OX, OY);
                    bb7.setScale(bb7.getScaleX() * L7.bbK, bb7.getScaleY() * L7.bbK);
                    bb7.setPositionY(bb7.getPositionY() + L7.bbUp);
                    node.addChild(bb7, 1);
                    node.addChild(BPUi.piece('ic_inf_7', OX, OY), 1);
                    var xs = [A('chest')[0], A('bb_stack_s')[0], A('ic_inf_7')[0]], tx = ['' + r.gems, 'x1', r.inf + 'm'];
                    for (var q = 0; q < 3; q++) node.addChild(BPUi.mtext('c7_amt7', tx[q], OX - (xs[q] - xs[0]), OY), 3);
                }
                if (done) {                       // anh 13/11 khuya: "day 1 màu sẫm, ko hiểu đã là nhận chưa" -> tick như mockup
                    var ck = BPArt.sprite('ic_check');
                    ck.setPosition(a[0] - OX, a[1] - OY + (i === 6 ? 0 : L7.checkDy));
                    ck.setScale(i === 6 ? 1 : L7.checkK);
                    node.addChild(ck, 4);
                }
                // gốc node dời về tâm ô (ruột kem / tâm ô 7) rồi đặt theo lưới mới G7 (cỡ G7.K): cả ô co giãn quanh tâm
                var cx = a[0] - OX, cy = a[1] - OY, kids = node.getChildren();
                for (var kc = 0; kc < kids.length; kc++) kids[kc].setPosition(kids[kc].getPositionX() - cx, kids[kc].getPositionY() - cy);
                node.setPosition(G7.pos[i][0], G7.pos[i][1]);
                node.setScale(G7.K);
                if (now || (!can && i === L.n)) {
                    // ô hôm nay phải nổi bật (anh 14/11 "quà 7 ngày slot hiện tại sáng ko rõ"): cả ô (khung + quà + chữ)
                    // phập phồng quanh tâm, nằm trên các ô bên cạnh; ô nhận được thì thêm quầng vàng thở + lấp lánh; đã
                    // nhận hôm nay thì ô ngày mai chỉ phập phồng nhẹ (biết mai nhận gì)
                    node.setLocalZOrder(zRow + 1);
                    var amp = now ? L7.pulse : L7.pulseNext;
                    node.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.55, G7.K * (1 + amp)).easing(cc.easeSineInOut()),
                                                                cc.scaleTo(0.55, G7.K).easing(cc.easeSineInOut()))));
                    if (now) {
                        if (BPArt.frame('fx_glow')) {
                            var gl = BPArt.sprite('fx_glow'), gs = BPArt.size(BPUiLayout.at[fr][4]), gz = BPArt.size('fx_glow');
                            gl.setScale(gs.w * L7.glowK / Math.max(1, gz.w), gs.h * L7.glowK / Math.max(1, gz.h));
                            gl.setColor(cc.color(255, 206, 80));
                            gl.setOpacity(150);
                            BPFx.glowBlend(gl);
                            node.addChild(gl, -1);
                            gl.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.55, 255), cc.fadeTo(0.55, 130))));
                        }
                        BPUi.sparkle(node, 0, 0, 110, 6, { loop: true, z: 6 });
                    }
                }
            }
            // hết lượt hôm nay (anh: "có nút claim nhưng ko ấn được"): nút xám, chữ = đồng hồ tới ngày mai, chạm = báo
            claimB._sp.setColor(can ? cc.color(255, 255, 255) : cc.color(150, 150, 160));
            claimB._lab.setVisible(can);
            claimB._wait.setVisible(!can);
            if (!can) waitTick();
        }
        function waitTick() {
            var now = new Date(), mid = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
            BPUi.retext(claimB._waitT, BPUi.clock((mid - now) / 1000));
        }
        function claim() {
            if (p.closed) return;
            if (!BPMeta.loginClaimable()) { BPUi.toast(host, U.loginTomorrow); return; }
            // anh 15/11 "nhận xong popup đóng, quà bay về slot": sảnh có _rewardFly -> giữ số gem / tim vô hạn trên thanh
            // trên tới khi quà bay tới (_gemHold / _infHold), đóng popup, quà bay từ ô vừa nhận
            var k = L.n, r0 = BPMeta.LOGIN7[k], fly = !!(host._rewardFly && r0);
            if (fly && r0.gems) host._gemHold = BPSave.get().gems;
            if (fly && r0.inf) host._infHold = true;
            var r = BPMeta.claimLogin();
            if (!r) { host._gemHold = null; host._infHold = null; return; }
            BPSound.play('chest');
            var a = A('c7_' + k), m = function (x, y) { return G7.at(k, a, x, y); }, c0 = m(a[0], a[1]);
            if (!fly) {
                burst(p, c0[0], c0[1]);
                refreshHost(host);
                build();
                return;
            }
            function wp(x, y) { return p.body.convertToWorldSpace(cc.p(x - OX, y - OY)); }
            var list = [], kinds = ['pick', 'shift', 'auto', 'stack'], q;
            function wq(xy) { return wp(xy[0], xy[1]); }
            if (k === 6) {
                if (r.gems) list.push({ kind: 'gems', wp: wq(m(A('chest')[0], A('chest')[1])) });
                var bs = A('bb_stack_s');
                if (r.stack) list.push({ kind: 'stack', wp: wq(m(bs[0], bs[1] + L7.bbUp)) });
                if (r.inf) list.push({ kind: 'inf', wp: wq(m(A('ic_inf_7')[0], A('ic_inf_7')[1])) });
            } else {
                if (r.gems) list.push({ kind: 'gems', wp: wq(c0) });
                for (q = 0; q < kinds.length; q++) if (r[kinds[q]]) list.push({ kind: kinds[q], wp: wq(m(a[0], a[1] + L7.bbUp)) });
            }
            refreshHost(host);
            p.close(function () { host._rewardFly(list); });
        }
        var claimB = p.btn('btn_claim_b', claim, 'btn_claim_b', U.claim, null, 0, G7.btnDy);
        claimB.setCascadeOpacityEnabled(true);
        var Tc = BPUiLayout.text.btn_claim_b || { size: 100 }, wfs = Math.round(Tc.size * L7.waitK);
        claimB._waitT = BPUi.olabel('00:00:00', wfs, { edge: [60, 60, 70] });
        claimB._waitT._maxW = L7.waitW;
        claimB._waitT.setPosition(L7.face[0], L7.face[1] - BPUi.CAP_DY * wfs);
        claimB.addChild(claimB._waitT, 2);
        claimB._wait = claimB._waitT;
        claimB._wait.runAction(cc.repeatForever(cc.sequence(cc.delayTime(1), cc.callFunc(function () {
            if (claimB._wait.isVisible()) waitTick();
        }))));
        build();
        show(p);
        return p;
    }

    /* ── Chọn ngày theo tiệm (kit8 lvpop + lvtiles) ───────────────────────────────────────────────────────── */

    /**
     * Popup chọn ngày (anh 15/11 "vẽ thêm gui level để chọn được level theo map hiện tại, trong gui map, nếu click map
     * nào mà map đó đã mở thì hiện gui level"): tên tiệm trên ruy băng, lưới 5 x 6 ngày giữa lòng gỗ — đã thắng (ô kem +
     * tích, chơi lại được), đang tới (ô tím sáng phập phồng; ngày khó = ô đỏ tía + lửa), chưa mở (ô đá + khoá, chạm = nhắc
     * thắng ngày đang tới trước). Chạm ngày chơi được: đóng popup, onPick(d).
     */
    function levels(host, sid, onPick) {
        var U = BPText.ui, rec = BPSave.shop(sid), G = BPUiLayout.at.lvsel_grid;
        if (!G) { onPick(Math.min(rec.day, BPMeta.DAYS)); return null; }
        var p = open(host, 'lvsel', BPText.shops[sid].name.toUpperCase(), { titleKey: 'lvsel_title', x: 'lvsel_x' });
        // khung to hết bề ngang (anh 24/11 "popup level để to hết bề ngang"): khung + ruy băng tên + nút X phóng FK quanh tâm
        // khung tới 1080 - 2 x LV.side (không cao quá chỗ trống của popup: màn thấp thì theo chiều cao), lưới theo lòng khung
        // đã phóng
        var fA = A('f_lvsel'), fz = p.frame.getContentSize(), fcx = fA[0] - OX, fcy = fA[1] - OY;
        var room = (host.HH - (host.popBB ? host.popBB() : 0)) / (p.k || 1) - 2 * LV.side;
        var FK = Math.min((1080 - 2 * LV.side) / fz.width, room / fz.height);
        [p.frame, p.title, p.xb].forEach(function (n) {
            if (!n) return;
            n.setPosition(fcx + (n.getPositionX() - fcx) * FK, fcy + (n.getPositionY() - fcy) * FK);
            n.setScale(n.getScaleX() * FK, n.getScaleY() * FK);
        });
        // lưới phủ kín lòng khung (anh 17/11 "cho to ra, full sát viền popup"): ô vuông to nhất vừa LV.box - pad (khe ngang
        // = gapK x ô), khe dọc giãn cho lấp đủ chiều cao
        var cols = LV.cols, rows = Math.ceil(BPMeta.DAYS / cols), B0 = LV.box;
        var B = { x0: fA[0] + (B0.x0 - fA[0]) * FK, x1: fA[0] + (B0.x1 - fA[0]) * FK, y0: fA[1] + (B0.y0 - fA[1]) * FK,
                  y1: fA[1] + (B0.y1 - fA[1]) * FK, pad: B0.pad * FK };
        var bw = B.x1 - B.x0 - 2 * B.pad, bh = B.y1 - B.y0 - 2 * B.pad;
        var TS = Math.min(bw / (cols + (cols - 1) * LV.gapK), bh / (rows + (rows - 1) * LV.gapK)), gap = TS * LV.gapK;
        var gapY = rows > 1 ? Math.max(gap, (bh - rows * TS) / (rows - 1)) : gap;
        var gw = cols * TS + (cols - 1) * gap, gh = rows * TS + (rows - 1) * gapY;
        var x0 = (B.x0 + B.x1) / 2 - gw / 2 + TS / 2, y0 = (B.y0 + B.y1) / 2 + gh / 2 - TS / 2, cur = Math.min(rec.day, BPMeta.DAYS);
        for (var d = 1; d <= BPMeta.DAYS; d++) {
            (function (d) {
                var i = d - 1, x = x0 + (i % cols) * (TS + gap) - OX, y = y0 - Math.floor(i / cols) * (TS + gapY) - OY;
                var won = d <= rec.best, now = !won && d === cur, hard = BPMeta.diff(sid, d) > 0;
                var kind = won ? 'done' : now ? (hard ? 'hard' : 'now') : 'lock';
                var n = new cc.Node();
                n.setPosition(x, y);
                n.setCascadeOpacityEnabled(true);
                var tile = BPArt.sprite('lvt_' + kind);
                tile.setScale(TS / G[2]);                          // khung ô vẽ theo cỡ lưới cũ G[2]
                n.addChild(tile, 0);
                n._size = cc.size(TS, TS);
                var st = LV[kind], fs = Math.round(TS * st.k);
                var l = BPUi.olabel(String(d), fs, { color: st.color, edge: st.edge, ew: st.ew, drop: st.drop });
                l.setPosition(st.dx * TS, st.dy * TS - BPUi.CAP_DY * fs);
                n.addChild(l, 2);
                p.add(n, 3);
                p.items.push(n);
                if (now) {
                    n.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.55, 1 + LV.pulse).easing(cc.easeSineInOut()),
                                                             cc.scaleTo(0.55, 1).easing(cc.easeSineInOut()))));
                    BPUi.sparkle(n, 0, 0, TS * 0.55, 3, { loop: true, z: 4, size: 0.5 });
                }
                BPUi.button(p.zone, n, function () {
                    if (kind === 'lock') {
                        BPUi.toast(host, U.winFirst(cur));
                        n.stopActionByTag(73);
                        var a = cc.sequence(cc.moveBy(0.05, 8, 0), cc.moveBy(0.05, -16, 0), cc.moveBy(0.05, 8, 0));
                        a.setTag(73);
                        n.runAction(a);
                        return;
                    }
                    BPSound.play('click');
                    p.close(function () { onPick(d); });
                }, { pad: gap / 2 });
            })(d);
        }
        // không bung lần lượt từng ô (anh 24/11 "bỏ action hiện từng phần tử trong popup level và paused"): cả popup bung một khối
        return p;
    }

    // Ô chọn ngày: số cỡ k x ô, dời (dx, dy) x ô (ô đã thắng: số lệch trái-trên tránh tích góc phải dưới; ô khoá: số mờ
    // tránh khoá góc phải dưới); chữ ô kem màu teal đậm (luật: không chữ nâu / tối trên nền kem)
    // box = lòng gỗ khung f_lvsel (toạ độ layout, đo ảnh khung 900 x 1413: viền trái/phải x 31 / 869, dưới ruy băng tên
    // y 210, đáy 1381 nhưng chừa lá trang trí 2 góc dưới tới 1240), pad = lề trong
    var LV = { cols: 5, pulse: 0.06, side: 8, box: { x0: 121, x1: 959, y0: 252, y1: 1290, pad: 14 }, gapK: 0.1,
               done: { k: 0.4, dx: -0.06, dy: 0.04, color: [22, 74, 86], edge: [255, 244, 222], ew: 2.5, drop: 0 },
               now: { k: 0.48, dx: 0, dy: 0, color: [255, 255, 255], edge: [74, 10, 96], ew: 4, drop: 3 },
               hard: { k: 0.46, dx: -0.04, dy: -0.02, color: [255, 255, 255], edge: [90, 6, 40], ew: 4, drop: 3 },
               lock: { k: 0.4, dx: -0.06, dy: 0.04, color: [214, 206, 226], edge: [60, 50, 76], ew: 3, drop: 2 } };

    // Upgrade 5 thẻ (card5): vạch dọc div (tỉ lệ bề ngang), icon trạm trong ô trái (icW x icH, lệch icDx), tên / sao /
    // mô tả ở nameDy / starDy / descDy (tỉ lệ cao thẻ, thu nameK / starK / descK), nút giá btnK, xu coinH, số priceK
    var U5 = { div: 0.31, icW: 0.8, icH: 0.86, icDx: 0, nameK: 0.84, nameDy: 0.25, starK: 0.95, starL: 20, starDy: -0.02,
               descK: 0.92, descDy: -0.27, btnK: 0.86, coinH: 70, priceK: 1.0, rowW: 236, checkK: 0.8 };

    // 7 ngày: tick ngày đã nhận (cỡ checkK, lệch checkDy lên trên chữ số), nút CLAIM chờ: đồng hồ cao clockH + giờ
    // Lưới 7 ngày (anh 17/11 "các ô đang sát và đè lên nhau, thiết kế lại cho rộng đẹp hơn"): mockup xếp ô cách 258 px
    // (ô 256) và hàng cách 270 px (ô 296 cao) -> dính ngang, tab Day hàng dưới đè đáy hàng trên. Khung f_login phóng
    // L7.frameK quanh tâm (cả ruy băng tên + nút X), ô thu L7.cardK, xếp giữa LÒNG GỖ (đo ảnh khung 924 x 1124: viền vàng
    // trong x 37..886, dưới ruy băng y 178 / đáy 1096 -> box so với tâm ảnh, y lên) với khe ngang gapX, khe dọc chia đều phần
    // dư (tối đa gapY). Ô thường: bbox so với tâm ruột kem y -136..160 (card7 296 cao, ruột lệch 12); ô 7: card7_wide 311.
    // Nút CLAIM dời xuống cùng đáy khung (giữ khoảng gối viền như mockup).
    function grid7(p) {
        var FK = L7.frameK, K = L7.cardK, B = L7.box, f = A('f_login'), fx = f[0] - OX, fy0 = f[1] - OY, fy = fy0 + L7.up;
        function grow(n) {
            if (!n) return;
            n.setPosition(fx + (n.getPositionX() - fx) * FK, fy + (n.getPositionY() - fy0) * FK);
            n.setScale(n.getScaleX() * FK, n.getScaleY() * FK);
        }
        grow(p.frame); grow(p.title); grow(p.xb);
        var top = fy + B.top * FK - L7.padTop, bot = fy + B.bot * FK + L7.padBot, cxm = fx + (B.x0 + B.x1) / 2 * FK;
        var h1 = (L7.c7[1] - L7.c7[0]) * K, h3 = L7.c7w * K;
        var gy = Math.max(0, Math.min(L7.gapY, (top - bot - 2 * h1 - h3) / 2)), tot = 2 * h1 + h3 + 2 * gy;
        var yT = (top + bot) / 2 + tot / 2, r1 = yT - L7.c7[1] * K, r2 = r1 - h1 - gy, r3 = yT - 2 * h1 - 2 * gy - h3 / 2;
        var dx = L7.cw * K + L7.gapX, pos = [], i;
        for (i = 0; i < 6; i++) pos.push([cxm + ((i % 3) - 1) * dx, i < 3 ? r1 : r2]);
        pos.push([cxm, r3]);
        return {
            K: K, pos: pos, btnDy: L7.up - p.frame.getContentSize().height / 2 * (FK - 1),
            // điểm (x, y) toạ độ khung 1620 của ô k (mockup, tâm a) -> chỗ mới (toạ độ khung 1620)
            at: function (k, a, x, y) { return [pos[k][0] + OX + (x - a[0]) * K, pos[k][1] + OY + (y - a[1]) * K]; }
        };
    }

    var L7 = { checkK: 0.8, checkDy: 12, waitK: 0.84, waitW: 372, face: [-1.5, 2.5],
               frameK: 1.1, cardK: 0.98, box: { x0: -425, x1: 424, top: 384, bot: -534 }, padTop: 26, padBot: 26,
               gapX: 34, gapY: 36, c7: [-136, 160], c7w: 311, cw: 256,
               up: 56,                                       // cả popup nhấc lên: nút CLAIM (dời theo đáy khung phóng) không đè thanh tab
               pulse: 0.07, pulseNext: 0.03, glowK: 1.45,      // ô hôm nay: phập phồng + quầng (glowK x cỡ khung)
               bbK: 0.86, bbUp: 14, doneUp: 12,                 // icon booster thu + nhấc, gem ô đã nhận nhấc (px khung)
               doneTint: [196, 186, 192], doneIc: [150, 145, 160], // ô đã nhận: khung thường nhuộm xám, icon mờ dưới tích
               dayUp: 4.5, day7Up: 5.5 };                        // nâng chữ Day N: khối chữ (cả đuôi y) vào giữa mặt tab

    /* ── Nâng cấp: Dụng cụ / Trang trí (m4_upgrade_t / m5_decor_t) ──────────────────────────────────────── */

    /** Dòng mô tả thẻ dụng cụ: tốc độ nấu cấp lv » cấp sau (hệ số BPCore K.TOOL_MULT), hết cấp = Max speed ×1.8. */
    function toolDesc(lv, cost) {
        var M = BPCore.K.TOOL_MULT, U = BPText.ui;
        function f(x) { return String(Math.round(x * 10) / 10); }
        if (!cost || lv >= M.length) return U.speedMax(f(M[M.length - 1]));
        return U.speedUp(f(M[lv - 1]).replace(/^1$/, '1.0'), f(M[lv]));
    }

    function upgrade(host, tab) {
        var U = BPText.ui, sid = BPSave.get().shop, shop = BPShops.byId(sid);
        var p = open(host, 'upg', U.upgrade, { titleKey: 'upg_title', x: 'upg_x' });
        var body = new cc.Node();
        p.add(body, 2);
        var tabsN = [];
        function setTab(t) {
            tab = t;
            body.removeAllChildren(true);
            p.zone._btns = p.zone._btns.filter(function (b) { return !b._tab; });
            for (var j = 0; j < tabsN.length; j++) tabsN[j].removeFromParent(true);
            tabsN = [];
            // nút tab: tab đang chọn dùng khung sáng (tab_on), tab kia khung tối (tab_off); Tools luôn bên trái
            var lt = BPUiLayout.at.tab_on, rt = BPUiLayout.at.tab_off;
            var tools = new cc.Node(), dec = new cc.Node();
            var tl = BPArt.sprite(t === 'tools' ? (lt ? lt[4] : 'tab_on') : (BPUiLayout.at.dtab_off ? BPUiLayout.at.dtab_off[4] : 'tab_off'));
            var dl = BPArt.sprite(t === 'decor' ? (BPUiLayout.at.dtab_on ? BPUiLayout.at.dtab_on[4] : 'tab_on') : (rt ? rt[4] : 'tab_off'));
            tools.addChild(tl); dec.addChild(dl);
            tools.setPosition(A('tab_on')[0] - OX, A('tab_on')[1] - OY);
            dec.setPosition(A('tab_off')[0] - OX, A('tab_off')[1] - OY);
            tools._size = tl.getContentSize(); dec._size = dl.getContentSize();
            // Decor đang chọn: hai khung đổi chỗ -> chữ dời theo mặt khung mới (bp_ui7._fit_tabs: T.swap)
            var TT = BPUiLayout.text, sw = t === 'decor';
            tools.addChild(BPUi.mtext('tab_tools', U.tools, A('tab_on')[0], A('tab_on')[1], { dy: sw ? ((TT.tab_tools || {}).swap || 0) : 0 }), 2);
            dec.addChild(BPUi.mtext('tab_decor', U.decor, A('tab_off')[0], A('tab_off')[1], { dy: sw ? ((TT.tab_decor || {}).swap || 0) : 0 }), 2);
            p.add(tools, 3); p.add(dec, 3);
            tabsN.push(tools, dec);
            tools._tab = dec._tab = 1;
            BPUi.button(p.zone, tools, function () { if (tab !== 'tools') setTab('tools'); });
            BPUi.button(p.zone, dec, function () { if (tab !== 'decor') setTab('decor'); });
            if (t === 'tools') buildTools(); else buildDecor();
            p.coinsT.setString(BPUi.fmt(BPSave.get().coins));
        }
        var grp = null;                                   // thẻ dụng cụ đang dựng trong nhóm thu (tiệm 5 dụng cụ)
        function addTo(n, z) { (grp || body).addChild(n, z === undefined ? 1 : z); return n; }
        function bput(key, dx, dy) { return addTo(BPUi.piece(key, OX - (dx || 0), OY - (dy || 0))); }
        function btext(key, str, dy, extra) {
            extra = extra || {}; extra.dy = dy;
            return addTo(BPUi.mtext(key, str, OX, OY, extra), 3);
        }
        function bbtn(key, cb, tkey, str, icons, dy) {
            var b = BPUi.pieceButton(key, OX, OY - dy);
            addTo(b, 2);
            // chữ giá đo trên nút btn_coin0 (mockup Tools): toạ độ trong nút = chữ - tâm btn_coin0, nút nào cũng vậy
            if (tkey) b.addChild(BPUi.mtext(tkey, str, A('btn_coin0')[0], A('btn_coin0')[1]), 2);
            b._tab = 1;
            BPUi.button(p.zone, b, cb);
            return b;
        }
        /**
         * Nút giá (kit7: nút xanh / xám trơn CÙNG cỡ, anh 13/11 khuya "nút to nhỏ ko đều, text tiền lệch"): xu fx_coin + số
         * căn giữa mặt nút, cả hàng thu cho lọt. Thiếu xu = nút xám, chạm báo.
         */
        function priceBtn(x, y, cost, cb) {
            var ok = BPSave.get().coins >= cost;
            var b = BPUi.frameButton(ok ? 'btn_coin5' : 'btn_coin5_off');
            b.setPosition(x - OX, y - OY);
            b.setScale(U5.btnK);
            b._s0 = U5.btnK;
            addTo(b, 2);
            var Tp = BPUiLayout.text.card_price || { size: 64 };
            iconRow(b, [{ f: 'fx_coin', h: U5.coinH },
                        { t: BPUi.olabel(BPUi.fmt(cost), Math.round(Tp.size * U5.priceK), { edge: ok ? [20, 92, 24] : [70, 70, 84] }) }],
                    8, U5.rowW);
            b._tab = 1;
            b._price = cost;                                   // nút giá (harness chọn đúng nút mua)
            BPUi.button(p.zone, b, function () {
                if (BPSave.get().coins < cost) { noCoins(host, cost, function () { setTab(tab); }); return; }
                cb();
            });
            return b;
        }
        /** Hình trạm trong game (chảo dầu: st_fryer nếu có) co vào hộp w x h, tâm phần có hình đặt ở (x, y). */
        function stIcon(id, x, y, w, h) {
            var st = null;
            for (var q = 0; q < shop.stations.length; q++) if (shop.stations[q].id === id) st = shop.stations[q];
            var fr = st && st.oil && BPArt.frame('st_fryer') ? 'st_fryer' : 'st_' + id;
            var key = fr === 'st_fryer' ? 'fryer' : id;
            // chảo riêng tiệm (20/11 tiệm 2 sa mạc st_fryer_cave, cùng khung st_fryer): sảnh không bật BPArt.setSkin
            if (fr === 'st_fryer' && shop.id && BPArt.frame('st_fryer_' + shop.id)) fr = 'st_fryer_' + shop.id;
            var ic = BPArt.sprite(fr);
            var cs = ic.getContentSize(), bx = (BPLayout.info.stBox || {})[key] || [0, 0, cs.width, cs.height];
            var ks = Math.min(w / (bx[2] - bx[0]), h / (bx[3] - bx[1]));
            ic.setScale(ks);
            ic.setPosition(x - OX + (cs.width / 2 - (bx[0] + bx[2]) / 2) * ks, y - OY + ((bx[1] + bx[3]) / 2 - cs.height / 2) * ks);
            return addTo(ic, 2);
        }
        /** Nhãn mtext `key` thu k lần, mép trái giữ ở T.left (chữ canh trái của mockup), tâm dọc y. */
        function ltext(key, str, k, y) {
            var T = BPUiLayout.text[key], l = BPUi.mtext(key, str, OX, OY);
            l.setScale(l.getScale() * k);
            l.setPosition(T.left + l._w() * l.getScale() / 2 - OX + (T.dx || 0) * k, y - OY + (T.dy || 0) * k);
            return addTo(l, 3);
        }
        function buildTools5(ids) {
            var c0 = A('card0'), c3 = A('card3'), H0 = fsize(BPUiLayout.at.card0[4]).h, F = fsize('card5'), n = ids.length;
            var top = c0[1] + H0 / 2, bot = c3[1] - H0 / 2;          // khoảng 4 thẻ mockup
            var gap = (top - bot - n * F.h) / (n - 1);
            var left = c0[0] - F.w / 2, div = left + F.w * U5.div;    // vạch dọc của thẻ (đo trên hình: 31 % bề ngang)
            var tl = BPUiLayout.text.card_name.left;
            var s0 = A('star0'), s4 = A('star_off0'), sdx = (s4[0] - s0[0]) / 3 * U5.starK;   // star_off0 = sao thứ 4 mockup
            for (var i = 0; i < n; i++) {
                (function (id, k) {
                    var cy = top - F.h / 2 - k * (F.h + gap);
                    var card = BPArt.sprite('card5');
                    card.setPosition(c0[0] - OX, cy - OY);
                    addTo(card, 1);
                    stIcon(id, (left + div) / 2 + U5.icDx, cy, (div - left) * U5.icW, F.h * U5.icH);
                    ltext('card_name', BPText.tools[id], U5.nameK, cy + F.h * U5.nameDy);
                    var lv = BPMeta.toolLevel(sid, id), cost = BPMeta.toolCost(sid, id);
                    for (var q = 0; q < 5; q++) {
                        var stS = BPArt.sprite(q < lv ? BPUiLayout.at.star0[4] : BPUiLayout.at.star_off0[4]);
                        stS.setScale(U5.starK);
                        stS.setPosition(tl + U5.starL + q * sdx - OX, cy + F.h * U5.starDy - OY);
                        addTo(stS, 2);
                    }
                    ltext('card_desc', toolDesc(lv, cost), U5.descK, cy + F.h * U5.descDy);
                    var bx = A('btn_coin0')[0];
                    if (!cost) {
                        var ck = BPArt.sprite('ic_check');
                        ck.setPosition(bx - OX, cy - OY);
                        ck.setScale(U5.checkK);
                        addTo(ck, 2);
                    } else {
                        priceBtn(bx, cy, cost, function () {
                            if (!BPMeta.upgradeTool(sid, id)) { noCoins(host, cost, function () { setTab('tools'); }); return; }
                            BPSound.play('upgrade');
                            burst(p, c0[0], cy);
                            refreshHost(host);
                            setTab('tools');
                        });
                    }
                })(ids[i], i);
            }
        }
        function buildTools() {
            var ids = [];
            for (var i = 0; i < shop.stations.length && i < 5; i++) ids.push(shop.stations[i].id);
            if (ids.length > 4 && BPArt.frame('card5')) { buildTools5(ids); return; }
            var c0 = A('card0'), s0 = A('star0'), s4 = A('star_off0'), sdx = (s4[0] - s0[0]) / 3;   // star_off0 = sao thứ 4
            // mockup vẽ 4 thẻ; tiệm 5 dụng cụ: mỗi thẻ dựng như thẻ 0 trong một nhóm thu đều KC (không bóp chữ), 5 thẻ
            // dàn cách đều đúng trong khoảng của 4 thẻ
            var KC = ids.length > 4 ? 4 / ids.length : 1, step = (A('card3')[1] - c0[1]) / 3;
            for (i = 0; i < ids.length; i++) {
                (function (id, k0) {
                    var k = KC < 1 ? 0 : k0, g = null, off = 1.5 * step - 2 * step * KC + k0 * step * KC;   // y lên
                    if (KC < 1) { g = new cc.Node(); body.addChild(g, 1); grp = g; }
                    var dy = A('card' + k)[1] - c0[1];
                    var cardN = bput('card' + k);
                    var UK = { cauldron: 0, mortar: 1, infuser: 2, filler: 3 }, uk = 'upg_ic' + UK[id], ic;
                    // tiệm 5 dụng cụ (quán ăn): hình trạm trong game (mockup Upgrade vẽ trạm thuốc cũ)
                    if (UK[id] !== undefined && BPUiLayout.at[uk] && KC >= 1) {
                        // hình trạm của mockup Upgrade (đo ở thẻ UK[id]) dời về thẻ k
                        ic = BPUi.piece(uk, OX, OY - (dy - (A('card' + UK[id])[1] - c0[1])));
                    } else {
                        ic = BPArt.sprite('st_' + id);
                        var cs = ic.getContentSize(), bx = (BPLayout.info.stBox || {})[id] || [0, 0, cs.width, cs.height];
                        // co theo phần có hình của khung (stBox), tâm phần có hình vào chỗ icon
                        var ks = Math.min(175 / (bx[2] - bx[0]), 150 / (bx[3] - bx[1]));
                        ic.setScale(ks);
                        ic.setPosition(c0[0] - 312 - OX + (cs.width / 2 - (bx[0] + bx[2]) / 2) * ks,
                                       c0[1] + dy - OY + ((bx[1] + bx[3]) / 2 - cs.height / 2) * ks);
                    }
                    addTo(ic, 2);
                    btext('card_name', BPText.tools[id], dy);
                    var lv = BPMeta.toolLevel(sid, id), cost = BPMeta.toolCost(sid, id);
                    for (var s = 0; s < 5; s++) {
                        var st = BPUi.piece(s < lv ? 'star0' : 'star_off0', OX - s * sdx + (s < lv ? 0 : (s4[0] - s0[0])), OY - dy);
                        addTo(st, 2);
                    }
                    btext('card_desc', toolDesc(lv, cost), dy);
                    if (!cost) {
                        var ck = BPArt.sprite('ic_check');
                        ck.setPosition(A('btn_coin0')[0] - OX, A('btn_coin0')[1] + dy - OY);
                        addTo(ck, 2);
                    } else {
                        var ok = BPSave.get().coins >= cost;
                        bbtn(ok ? 'btn_coin0' : 'btn_coin_off3', function () {
                            if (!BPMeta.upgradeTool(sid, id)) { noCoins(host, cost, function () { setTab('tools'); }); return; }
                            BPSound.play('upgrade');
                            burst(p, A('card' + k)[0], A('card' + k)[1] + (g ? off : 0));
                            refreshHost(host);
                            setTab('tools');
                        }, 'card_price', BPUi.fmt(cost), null, ok ? dy : dy - (A('btn_coin_off3')[1] - A('btn_coin0')[1]));
                    }
                    if (g) {                                  // thẻ k0 của 5: thu quanh tâm thẻ, hạ xuống chỗ của nó
                        var C = cardN.getPosition();
                        g.setScale(KC);
                        g.setPosition(C.x * (1 - KC), C.y * (1 - KC) + off);
                        grp = null;
                    }
                })(ids[i], i);
            }
        }
        function buildDecor() {
            var D = BPMeta.decorList(sid), rec = BPSave.shop(sid), n = BPMeta.decorBuilt(sid);
            // thanh tiến độ = LUẬT 3 LỚP (memory progress-bar-mat-cat-thang, anh nhắc mãi; trước 24/11 khuya: ruột bar_fill +
            // khúc đầu phải bo tròn bằng ProgressTimer thứ hai = đầu tròn giữa thanh, sai luật): rãnh bar_trk (z0) < ruột
            // bar_fil cc.ProgressTimer mặt cắt thẳng, chạy 0 -> % lúc mở (z1) < viền vàng RỖNG bar_rim che mép (z2) < sao
            // up_star (z3). Rãnh / ruột theo tiệm (bar_trk_cave / _lava ... qua skin BPArt). Codex nền trong suốt:
            // bp-art/opt24/bar3 (mk_bar3.py). Viền 738 x 79 nằm đúng capsule bar_frame cũ (hàng UB.top.., mép phải cột 762,
            // đầu trái khuất dưới sao từ cột UB.x0); sao đặt đúng sao vẽ sẵn của bar_frame (đo khớp mẫu)
            var UB = BPPopups.UPBAR, bfa = A('bar_frame'), bsz = fsize('bar_frame'), rsz = fsize('bar_rim');
            var rx = bfa[0] - bsz.w / 2 + UB.x0 + rsz.w / 2 - OX, ry = bfa[1] + bsz.h / 2 - UB.top - rsz.h / 2 - OY;
            var trk = BPArt.sprite('bar_trk');
            trk.setPosition(rx + UB.hdx, ry);
            addTo(trk, 0);
            if (n > 0) {
                var bf = new cc.ProgressTimer(BPArt.sprite('bar_fil'));
                bf.setType(cc.ProgressTimer.TYPE_BAR);
                bf.setMidpoint(cc.p(0, 0.5));
                bf.setBarChangeRate(cc.p(1, 0));
                bf.setPercentage(0);
                bf.setPosition(rx + UB.hdx, ry);
                addTo(bf, 1);
                bf.runAction(cc.sequence(cc.delayTime(UB.t0), cc.progressFromTo(UB.t, 0, 100 * n / Math.max(1, D.length)).easing(cc.easeSineOut())));
            }
            var rim = BPArt.sprite('bar_rim');
            rim.setPosition(rx, ry);
            addTo(rim, 2);
            var star = BPArt.sprite('up_star');
            star.setScale(UB.star[2]);
            star.setPosition(bfa[0] - bsz.w / 2 + UB.star[0] - OX, bfa[1] + bsz.h / 2 - UB.star[1] - OY);
            addTo(star, 3);
            btext('bar_n', U.built(n, D.length), 0);
            var c0 = A('dcard0');
            var icons = { lantern: 'di_lantern', flowers: 'di_flowers', sign: 'di_sign', bench: 'di_bench' };
            for (var i = 0; i < D.length; i++) {
                (function (it, k) {
                    var id = it[0], cost = it[1], dy = A('dcard' + k)[1] - c0[1];
                    bput('dcard' + k);
                    var ik = icons[id], ia = A(ik), base = A('dcard' + ['lantern', 'flowers', 'sign', 'bench'].indexOf(id));
                    var ic = BPUi.piece(ik, OX, OY);
                    ic.setPosition(ia[0] - OX, ia[1] - base[1] + c0[1] + dy - OY);
                    addTo(ic, 2);
                    var nm = BPText.decor[id];
                    btext('dcard_name', nm[0], dy);
                    btext('dcard_name2', nm[1], dy);
                    if (rec.decor[id]) {
                        var ck = BPUi.piece('ic_check', OX, OY - dy);
                        addTo(ck, 2);
                    } else {
                        var key = 'dbtn0';
                        priceBtn(A(key)[0], c0[1] + dy, cost, function () {      // giữa dọc thẻ như nút cũ
                            var r = BPMeta.buildDecor(sid, id);
                            if (!r) { noCoins(host, cost, function () { setTab('decor'); }); return; }
                            burst(p, A('dcard' + k)[0], A('dcard' + k)[1]);
                            if (r === 'full') gift(host, BPMeta.DECOR_REWARD, p, 'dcard' + k);
                            refreshHost(host);
                            // sảnh Home: món bay từ thẻ về vòng búa, popup đóng (BPLobby.decorFly)
                            if (host.decorFly && host.decorFly(id, ic, p)) { p.zone.off = true; return; }
                            BPSound.play('upgrade');
                            setTab('decor');
                            // món vừa mua phải THẤY ngoài sân (anh 14/11 "mua thì vòng sáng biến mất, không thấy mấy thứ mua
                            // đâu"): khoá chạm, đóng popup rồi dựng lại Home — món mới bung lên đúng vòng búa (BPLobby._decorNew)
                            p.zone.off = true;
                            host._decorNew = id;
                            var home = function () { if (host.tab === 'home' && host.show) { host.tab = null; host.show('home'); } };
                            host.runAction(cc.sequence(cc.delayTime(0.45), cc.callFunc(function () {
                                if (p.closed) home(); else p.close(home);
                            })));
                        });
                    }
                })(D[i], i);
            }
        }
        p.put('pill_coin_s', 2);
        p.coinsT = p.text('upg_coins', BPUi.fmt(BPSave.get().coins));
        setTab(tab || 'tools');
        show(p);
        return p;
    }

    /* ── Cửa hàng (tab SHOP của sảnh, m5_shop_t) ─────────────────────────────────────────────────────────── */

    // nút video shop (anh 15/11 "icon video trong button ở shop hơi bé", "text +8m khu 2x speed lệch"): nút xanh TRƠN
    // (bp_ui7.video_blanks) + hàng [TV] / [TV][+8m] giữa mặt nút (iconRow) — TV cao gH / xH px, khe gap, hàng rộng tối đa xW
    var SHOPV = { gH: 46, xH: 50, gap: 10, xW: 220, dH: 54 };          // gH / xH: icon video kit11 (16/11), dH: nút Daily

    /** Đổi nút video in sẵn TV sang nút trơn `frame` + hàng icon / chữ giữa mặt (thiếu frame trơn: giữ nút cũ). */
    function blankVid(b, frame, parts, gap, maxW) {
        if (!b || !BPArt.frame(frame)) return;
        b._sp.setSpriteFrame(BPArt.frame(frame));
        b._frame = frame;
        iconRow(b, parts, gap || 0, maxW);
    }

    function shopTab(lobby, parent, dy) {
        var U = BPText.ui, z = lobby.zone;
        // vào tab (BPLobby._enter, anh 17/11 "slot còn hiện trước background nền shop, chưa theo thứ tự"): khung bảng trước,
        // rồi từng thẻ theo thứ tự đọc; mọi mảnh của một thẻ (khung thẻ, icon, chữ, nút) cùng dấu IN -> bung như một khối
        var IN = null;
        function grp(o, k, s) { IN = { o: o, k: k || 'pop', c: null, s: s || 0 }; }
        function mk(n) { if (IN && typeof BPLobby !== 'undefined') { BPLobby.inMark(n, IN.o, IN.k, IN.c, IN.s); if (!IN.c) IN.c = n.getPosition(); } return n; }
        function put(key, ddx, ddy) { var s = BPUi.piece(key, -(ddx || 0), -dy - (ddy || 0)); parent.addChild(s, 1); return mk(s); }
        function text(key, str, ddx, ddy) { var l = BPUi.mtext(key, str, -(ddx || 0), -dy - (ddy || 0)); parent.addChild(l, 3); return mk(l); }
        function btn(key, cb, tkey, str, ddx, ddy) {
            var b = BPUi.pieceButton(key, -(ddx || 0), -dy - (ddy || 0));
            mk(b);
            parent.addChild(b, 2);
            if (tkey) b.addChild(BPUi.mtext(tkey, str, -(ddx || 0) + b.getPositionX(), -dy - (ddy || 0) + b.getPositionY()), 2);
            BPUi.button(z, b, cb);
            return b;
        }
        for (var fi = 0; fi < 3; fi++) if (BPUiLayout.at['f_shop' + fi]) { grp(1 + fi * 0.4, 'pop', 0.86); put('f_shop' + fi); }
        // gem miễn phí: BPMeta.SHOP_ADS lượt QC / ngày (5 từ 13/11 tối) trên 3 thẻ của mockup — thẻ đầu sáng = lượt còn
        // (tối đa 3 thẻ), dòng "N left today" đếm đủ
        var left = BPMeta.shopAdsLeft(), cards = 0;
        while (BPUiLayout.at['card_g' + cards]) cards++;
        for (var i = 0; i < cards; i++) {
            (function (k) {
                var dx = A('card_g' + k)[0] - A('card_g0')[0];
                grp(3 + k * 0.5);
                put('card_g' + k);
                put('gems_g0', dx);
                text('shop_amt', String(BPMeta.SHOP_AD_GEMS), dx);
                var used = k >= Math.min(cards, left);
                if (used) {
                    var ck = BPArt.sprite('ic_check');
                    var bp = A('btn_vid_g0');
                    ck.setPosition(bp[0] + dx, bp[1] + dy);
                    ck.setScale(0.7);
                    parent.addChild(ck, 2);
                    mk(ck);
                } else {
                    var vb = btn('btn_vid_g0', function () {
                        BPUi.watchAd(lobby, 'shop_gems', function () {
                            var S = BPSave.get().shopAds;
                            S.n++;
                            BPSave.grant({ gems: BPMeta.SHOP_AD_GEMS });
                            if (lobby._reward) lobby._reward({ gems: BPMeta.SHOP_AD_GEMS }, vb.convertToWorldSpace(cc.p(0, 0)));
                            lobby.refresh();
                        });
                    }, null, null, dx);
                    blankVid(vb, 'btn_vblank_g', [{ f: 'ic_vid', h: SHOPV.gH }]);
                }
            })(i);
        }
        grp(4.6, 'fade');
        text('shop_left', U.leftToday(left));
        // booster: mua 1 bằng gem
        var B = ['pick', 'shift', 'auto', 'stack'];
        for (i = 0; i < 4; i++) {
            (function (k) {
                var kind = B[k];
                grp(5 + k * 0.5);
                put('card_b' + k);
                var icon = put('bs_' + kind);
                // nút + chữ giá đo ở ô 0, dời theo ô k (dùng khoá btn_price<k> là dời hai lần)
                var d = off('btn_price' + k, 'btn_price0');
                var pb = btn('btn_price0', function () {
                    if (!needGems(lobby, BPMeta.BOOST_PRICE[kind])) return;
                    var r = {}; r[kind] = 1;
                    BPSave.grant(r);
                    if (lobby._reward) lobby._reward(r, pb.convertToWorldSpace(cc.p(0, 0)), { to: icon.getParent().convertToWorldSpace(icon.getPosition()) });
                    else BPUi.toast(lobby, BPText.boosters[kind].name + ' +1');
                    lobby.refresh();
                }, 'shop_price', String(BPMeta.BOOST_PRICE[kind]), d[0], d[1]);
            })(i);
        }
        // x2 tốc độ
        grp(7.2);
        var clk = put('ic_clock');
        var X = BPSave.get().x2;
        var xb = btn('btn_vid_x2', function () {
            BPUi.watchAd(lobby, 'x2', function () {
                X.bank += BPMeta.X2_AD_MIN * 60;
                BPSave.flush();
                if (lobby._reward) lobby._reward({ x2: BPMeta.X2_AD_MIN }, xb.convertToWorldSpace(cc.p(0, 0)), { to: clk.getParent().convertToWorldSpace(clk.getPosition()) });
                else BPUi.toast(lobby, '2X +' + BPMeta.X2_AD_MIN + 'm');
            });
        }, BPArt.frame('btn_vblank_x2') ? null : 'shop_8m', U.plusMin(BPMeta.X2_AD_MIN));
        var T8 = BPUiLayout.text.shop_8m || { size: 57, edge: [4, 69, 4] };
        blankVid(xb, 'btn_vblank_x2', [{ f: 'ic_vid', h: SHOPV.xH },
                                       { t: BPUi.olabel(U.plusMin(BPMeta.X2_AD_MIN), T8.size, { color: T8.color, edge: T8.edge, ew: T8.ew }) }],
                 SHOPV.gap, SHOPV.xW);
        grp(7.7);
        text('shop_20m', U.plusMin(BPMeta.X2_GEM_MIN));
        var xg = btn('btn_gem_x2', function () {
            if (!needGems(lobby, BPMeta.X2_GEMS)) return;
            X.bank += BPMeta.X2_GEM_MIN * 60;
            BPSave.flush();
            if (lobby._reward) lobby._reward({ x2: BPMeta.X2_GEM_MIN }, xg.convertToWorldSpace(cc.p(0, 0)), { to: clk.getParent().convertToWorldSpace(clk.getPosition()) });
            else BPUi.toast(lobby, '2X +' + BPMeta.X2_GEM_MIN + 'm');
            lobby.refresh();
        }, 'shop_1200', String(BPMeta.X2_GEMS));
    }

    /* ── Thắng ngày (m4_win_t) ───────────────────────────────────────────────────────────────────────────── */

    // 2 nút đáy popup thắng (anh 17/11 "chưa có video thì tự căn nút next ra giữa, có thì vẽ lại 2 nút cho cân đối ... đang
    // hơi lệch và đè viền popup"): cân giữa LÒNG GỖ khung f_win (đo ảnh khung 972 px: lòng gỗ hàng nút x 178..836 -> tâm lệch
    // phải cx so với tâm khung, rộng w), chừa pad mỗi bên + khe gap; thiếu chỗ thì thu cả hai nút cùng tỉ lệ; nâng dy khỏi viền
    // đáy. Một nút (chưa có video / đã xem x2) -> NEXT ra giữa, cỡ gốc.
    var WINB = { cx: 21, w: 659, pad: 22, gap: 18, dy: 10 };
    function winButtons(p, x2, nx, anim) {
        var cx = A('f_win')[0] - OX + WINB.cx, y = A('btn_next')[1] - OY + WINB.dy;
        var list = x2 && x2.isVisible() && !x2._used ? [x2, nx] : [nx], gap = list.length > 1 ? WINB.gap : 0, wsum = 0, i;
        for (i = 0; i < list.length; i++) wsum += list[i]._size.width;
        var k = Math.min(1, (WINB.w - 2 * WINB.pad - gap) / wsum), x = cx - (wsum * k + gap) / 2;
        for (i = 0; i < list.length; i++) {
            var b = list[i], bw = b._size.width * k, tx = x + bw / 2;
            b._s0 = k;
            b.stopActionByTag(78);
            if (!anim) { b.setPosition(tx, y); b.setScale(k); }
            else {
                if (b.getScale() < 0.01) b.setPosition(tx, y);       // nút mới hiện: bung tại chỗ
                var mv = cc.spawn(cc.moveTo(0.28, tx, y), cc.scaleTo(0.28, k)).easing(cc.easeBackOut());
                mv.setTag(78);
                b.runAction(mv);
            }
            x += bw + gap;
        }
    }

    function win(board, e, onNext) {
        var U = BPText.ui, day = board.day;
        var p = open(board, 'win', U.win(day), { titleKey: 'win_title', titleW: 640, back: false });
        // reo -> nhảy cẫng (lấp lánh) -> cười khép miệng
        BPUi.flip(p.put('witch_happy', 3), 'witch_happy', [[0, 0.45], [1, 0.4, 22], [0, 0.35], [1, 0.4, 22], [2, 0.7]]);
        p.put('slot_coin', 2); p.put('slot_gem', 2);
        p.put('ic_coins', 3); p.put('ic_gems', 3);
        var ct = p.text('win_coins', '+0'), gt = p.text('win_gems', '+0');
        var stars = [p.put('star_l', 4), p.put('star_m', 4), p.put('star_r', 4)];
        var gems = e.gems;
        var x2 = null;
        if (day >= BPMeta.BONUS_ADS_FROM) {
            x2 = p.btn('btn_x2', function () {
                BPUi.watchAd(board, 'win_x2', function () {
                    BPSave.grant({ gems: gems });
                    if (BPLobby.pend) BPLobby.pend.gems += gems;
                    BPUi.countUp(gt, gems, gems * 2, 0.6, '+');
                    gems *= 2;
                    BPSound.play('gem');
                    x2._used = true;
                    x2.setVisible(false);
                    winButtons(p, x2, nx, true);                    // NEXT trượt về giữa
                    burst(p, A('slot_gem')[0], A('slot_gem')[1]);
                });
            }, 'btn_x2', U.x2, ['ic_video_w']);
        }
        var nx = p.btn('btn_next', function () { p.close(onNext); }, 'btn_next', U.next);
        // chưa có video: x2 ẩn (ra khỏi danh sách bung), NEXT một mình giữa; video sẵn lúc popup còn mở -> x2 bung, xếp lại
        var adNow = BPUi.adReady();
        if (x2 && !adNow) {
            x2.setVisible(false);
            p.items.splice(p.items.indexOf(x2), 1);
        }
        winButtons(p, x2, nx, false);
        p.auto = function () { p.close(onNext); };
        BPUi.reveal(p.items.filter(function (n) { return stars.indexOf(n) < 0; }), 0.2, 0.05);
        if (x2 && !adNow) {
            var wa = cc.repeatForever(cc.sequence(cc.delayTime(0.8), cc.callFunc(function () {
                if (x2._used || x2.isVisible() || !BPUi.adReady()) return;
                x2.setVisible(true);
                x2.setOpacity(255);
                x2.setScale(0);
                winButtons(p, x2, nx, true);
                p.body.stopActionByTag(79);
            })));
            wa.setTag(79);
            p.body.runAction(wa);
        }
        for (var i = 0; i < 3; i++) {
            (function (s, k) {
                var sc = s.getScaleX(), sy = s.getScaleY();
                s.setScale(0);
                s.runAction(cc.sequence(cc.delayTime(0.45 + k * 0.22), cc.callFunc(function () { BPSound.play('star'); }),
                    cc.scaleTo(0.26, sc * 1.25, sy * 1.25).easing(cc.easeBackOut()), cc.scaleTo(0.1, sc, sy)));
                var a = A(['star_l', 'star_m', 'star_r'][k]);
                BPUi.sparkle(p.body, a[0] - OX, a[1] - OY, 80, 6, { t0: 0.55 + k * 0.22, z: 20 });
            })(stars[i], i);
        }
        ct.runAction(cc.sequence(cc.delayTime(1.1), cc.callFunc(function () { BPUi.countUp(ct, 0, e.coins, 0.6, '+'); BPSound.play('coins'); })));
        gt.runAction(cc.sequence(cc.delayTime(1.3), cc.callFunc(function () { BPUi.countUp(gt, 0, gems, 0.5, '+'); if (gems > 0) BPSound.play('gem'); })));
        BPUi.sparkle(p.body, 0, A('star_m')[1] - OY, 260, 10, { loop: true, z: 1, size: 0.5 });
        return p;
    }

    /* ── Thua ngày (m4_lose) ─────────────────────────────────────────────────────────────────────────────── */

    function lose(board, onRetry, onHome) {
        var U = BPText.ui;
        var p = open(board, 'lose', U.closed, { titleKey: 'lose_title', back: false });
        // buồn -> nhắm mắt rơi lệ -> lau mắt
        BPUi.flip(p.put('witch_sad', 2), 'witch_sad', [[0, 1.3], [1, 1.1], [0, 0.6], [2, 1.2]]);
        var h = p.put('ic_broken', 3);
        p.text('lose_n', '-1');
        p.text('lose_msg', U.lostLife, { maxW: 430 });
        p.btn('btn_retry', function () { p.close(onRetry); }, 'btn_retry', U.retry);
        p.btn('btn_home', function () { p.close(onHome); }, 'btn_home', U.home);
        p.auto = function () { p.close(onRetry); };
        show(p);
        h.runAction(cc.sequence(cc.delayTime(0.6), cc.callFunc(function () { BPSound.play('heart'); }),
                                cc.repeat(cc.sequence(cc.rotateTo(0.06, 8), cc.rotateTo(0.06, -8)), 3),
                                cc.rotateTo(0.05, 0)));
        return p;
    }

    /* ── Cứu màn (m4_saveme) ─────────────────────────────────────────────────────────────────────────────── */

    function saveMe(board, kind, gems, onSave, onDecline) {
        var U = BPText.ui, T = U.save[kind] || U.save.slots;
        // titleGrow: chữ OUT OF SPACE! to thêm (anh 24/11; số đo ruy băng cho 381 px = cỡ ~56, nhỏ hơn tiêu đề popup khác)
        var p = open(board, 'save', T.title, { titleKey: 'save_title', x: 'save_x', back: false, titleGrow: 1.13,
                                                onClose: function () { p.close(onDecline); } });
        // túi phập phồng theo cỡ TUYỆT ĐỐI (anh 24/11 "icon túi cho to hơn": scaleBy chốt cỡ lúc popup đang bung 0,6 trên
        // máy thật -> túi teo còn 0,6 mãi; cùng lỗi bong bóng đơn 17/11)
        var icon = p.put('sack', 2), ik = icon.getScale();
        icon.runAction(cc.sequence(cc.delayTime(0.7), cc.callFunc(function () {
            icon.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.8, ik * 1.04), cc.scaleTo(0.8, ik))));
        })));
        p.text('save_msg1', T.msg[0], { maxW: 600 });
        p.text('save_msg2', T.msg[1], { maxW: 600 });
        p.btn('btn_free', function () {
            BPUi.watchAd(board, 'saveme_' + kind, function () { p.close(onSave); });
        }, 'btn_free', U.free, ['ic_video_s']);
        p.btn('btn_gems', function () {
            if (!needGems(board, gems, p)) return;
            p.close(onSave);
        }, 'btn_gems', BPUi.fmt(gems), ['ic_gem_s']);
        gemBar(p);
        p.auto = function () { p.close(onDecline); };
        show(p);
        BPUi.sparkle(p.body, A('sack')[0] - OX, A('sack')[1] - OY, 150, 6, { loop: true, z: 4 });
        return p;
    }

    /* ── Ngày khó (m4_daystart) ──────────────────────────────────────────────────────────────────────────── */

    function dayStart(host, day, diff, cust, onPlay) {
        var U = BPText.ui;
        var p = open(host, 'day', diff >= 2 ? U.superHard : U.hard, { titleKey: 'day_title' });
        var sk = p.put('skull', 3);
        sk.runAction(cc.repeatForever(cc.sequence(cc.moveBy(0.7, 0, 8), cc.moveBy(0.7, 0, -8))));
        p.text('day_big', U.dayN(day));
        p.put('pill_kid', 2);
        p.text('day_cust', String(cust));
        p.btn('btn_play_d', function () { p.close(onPlay); }, 'btn_play_d', U.play);
        p.auto = function () { p.close(onPlay); };
        show(p);
        BPUi.sparkle(p.body, A('skull')[0] - OX, A('skull')[1] - OY, 120, 5, { loop: true, z: 5 });
        BPSound.play('hard');
        return p;
    }

    /* ── Booster mới / mua booster (m4_booster_r2) ──────────────────────────────────────────────────────── */

    function boosterBase(board, kind, title, o) {
        var B = BPText.boosters[kind];
        var p = open(board, 'boost', title, { titleKey: 'bo_title', back: o.back, x: o.x, onClose: o.onClose });
        var ic = BPArt.sprite('bb_' + kind), a = BPUiLayout.at.bb_pick;
        ic.setPosition(a[0] - OX, a[1] - OY);
        // mọi booster cùng cỡ hình Magic Hand đo trên mockup (bb_shift / bb_auto / bb_stack đo ở ô 7 ngày, nhỏ hơn)
        var kw = fsize('bb_pick').w * a[2], iw = Math.max(1, fsize('bb_' + kind).w);
        ic.setScale(kw / iw);
        p.add(ic, 3);
        p.items.push(ic);
        BPUi.sparkle(p.body, a[0] - OX, a[1] - OY, 130, 6, { loop: true, z: 4 });
        p.text('bo_name', B.name, { maxW: 560 });
        p.text('bo_desc1', B.desc[0], { maxW: 560 });
        p.text('bo_desc2', B.desc[1], { maxW: 560 });
        return p;
    }

    /** Viên "xN" dưới tên booster: viên tối + hình booster nhỏ + chữ. */
    function countPill(p, kind, str) {
        p.put('pill_x2', 2);
        var mini = BPArt.sprite('bo_' + kind), pa = A('pill_x2'), ms = BPArt.size('bo_' + kind);
        mini.setScale(92 / Math.max(1, ms.w));             // hình booster tròn trong viên: cỡ ~ cao viên như mockup
        mini.setPosition(pa[0] - 80 - OX, pa[1] - OY);
        p.add(mini, 3);
        p.items.push(mini);
        p.text('bo_x2', str);
    }

    function newBooster(board, kind, onDone) {
        var U = BPText.ui;
        var p = boosterBase(board, kind, U.newBooster, { back: false });
        countPill(p, kind, 'x2');
        BPSound.play('newthing');
        p.btn('btn_gotit', function () { p.close(onDone); }, 'btn_gotit', U.gotIt);
        p.auto = function () { p.close(onDone); };
        show(p);
        return p;
    }

    /** Hết booster: xem QC +1 hoặc mua 1 bằng gem (cùng khung popup booster, hai nút kiểu popup cứu màn). */
    function buyBooster(board, kind, onDone) {
        var U = BPText.ui, price = BPMeta.BOOST_PRICE[kind];
        // anh 15/11 "khi booster hết, popup hiện ra nhưng ko tắt được": thêm nút X (trước chỉ có phím Back)
        var p = boosterBase(board, kind, BPText.boosters[kind].name.toUpperCase(),
                            { x: BPUiLayout.at.bo_x ? 'bo_x' : null, onClose: function () { p.close(onDone); } });
        countPill(p, kind, 'x1');
        var g = A('btn_gotit'), f = A('btn_free'), gm = A('btn_gems');
        var midY = (f[1] + gm[1]) / 2;
        p.btn('btn_free', function () {
            BPUi.watchAd(board, 'boost_' + kind, function () {
                var r = {}; r[kind] = 1; BPSave.grant(r); p.close(onDone);
                if (board._boostGot) board._boostGot(kind, 1, p.body.convertToWorldSpace(cc.p(0, 0)));
            });
        }, 'btn_free', U.free, ['ic_video_s'], 0, g[1] - midY);
        p.btn('btn_gems', function () {
            if (p.busy || !needGems(board, price, p)) return;
            p.busy = true;                                   // chờ số gem chạy xong mới đóng: chặn chạm 2 lần
            var r = {}; r[kind] = 1; BPSave.grant(r);
            p.root.runAction(cc.sequence(cc.delayTime(0.35), cc.callFunc(function () {
                p.close(onDone);
                if (board._boostGot) board._boostGot(kind, 1, p.body.convertToWorldSpace(cc.p(0, 0)));
            })));
        }, 'btn_gems', String(price), ['ic_gem_s'], 0, g[1] - midY);
        gemBar(p);
        show(p);
        p.onBack = function () { p.close(onDone); };
        p.auto = p.onBack;
        return p;
    }

    return {
        confirmExit: confirmExit, noGems: noGems, noCoins: noCoins,
        pause: pause, settings: settings, noLives: noLives, daily: daily, login7: login7, upgrade: upgrade,
        shopTab: shopTab, win: win, lose: lose, saveMe: saveMe, dayStart: dayStart, newBooster: newBooster,
        buyBooster: buyBooster, levels: levels
    };
})();
// thanh sao popup UPGRADE 3 lớp (buildDecor): đầu trái viền x0 / hàng trên top (px bar_frame cũ, gốc trái-trên), lệch tâm lỗ
// viền hdx, sao [tâm x, tâm y (px bar_frame, từ trên), cỡ]; ruột chạy 0 -> % sau t0 trong t giây
BPPopups.UPBAR = { x0: 24, top: 13, hdx: 0.5, star: [56.0, 48.5, 1], t0: 0.15, t: 0.75 };
