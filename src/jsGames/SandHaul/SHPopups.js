// FILE: src/jsGames/SandHaul/SHPopups.js
/**
 * Các popup của Sky Sand: Airport Jam theo mockup anh duyệt (ss_win / ss_revive / ss_fail / ss_booster / ss_settings /
 * ss_noboost) + bảng cheat của gói test. Hình = art thật (trang sh_popup / sh_buttons / sh_illu, nạp khi cần qua
 * SHArt.need('pop')), vị trí = SHArt.POS sinh từ manifest; chữ trên nút / ruy băng nằm sẵn trong art, chữ đổi được (số xu,
 * câu mô tả) do code viết (SHArt.TEXT + SHText). Mỗi hàm dựng xong thì open() luôn và trả Pop.
 *
 * Tranh nhỏ trong popup thắng (tranh gốc) / thua (cát còn lại): SHCanvas riêng (thumb_canvas.png — texture KHÁC tranh
 * chính), tô từ dữ liệu tranh / lưới (tô màu theo pixel, không phải vẽ asset), đặt DƯỚI khung billboard nhỏ đúng lòng
 * khung (GEO.bb_hole, như billboard màn chơi).
 */
var SHPopups = (function () {
    var THUMB = 'res/SandHaul/canvas/thumb_canvas.png';
    var BOOST_FRAME = { hammer: 'booster_hammer', wand: 'booster_wand', rainbow: 'booster_rainbow' };
    // khung TẠM khi atlas chưa có art máy bay cầu vồng (agent art làm song song 16/11; merge art là tự ăn): icon ô đạo cụ 3 cũ +
    // tranh minh hoạ của Quick Fill
    var FALLBACK = { booster_rainbow: 'booster_fan', illu_rainbow: 'illu_booster' };

    /** Tên khung có trong atlas: `name`, chưa có thì khung tạm FALLBACK (SHArt.has — gọi SAU khi nạp trang). */
    function artName(name) { return SHArt.has(name) || !FALLBACK[name] ? name : FALLBACK[name]; }

    /** Icon đạo cụ `kind` (ô đạo cụ, popup NEW BOOSTER / GET MORE, cheat). */
    function boostFrame(kind) { return artName(BOOST_FRAME[kind]); }

    /** Billboard nhỏ (khung + 2 chân) tại POS[bbKey] + tranh trong lòng: src = {pic} (tranh gốc) / {grid, lut} (cát còn lại). */
    function billboard(pop, bbKey, legKeys, src) {
        var P = SHArt.pos(bbKey), r = SHArt.rel(bbKey, pop.key), G = SHArt.GEO, sc = P[3];
        var fw = G.bb_size[0] * sc, fh = G.bb_size[1] * sc, x0 = r.x - fw / 2, yTop = r.y + fh / 2;
        // chân: dưới mép khung, 11,5 % / 88,5 % bề ngang (như compose.py của agent art)
        for (var i = 0; i < legKeys.length; i++) {
            var L = SHArt.pos(legKeys[i]), leg = SHArt.sprite(L[0], L[3]), lh = leg.getContentSize().height * L[3];
            leg.setPosition(x0 + fw * (i === 0 ? 0.115 : 0.885), yTop - fh + 14 - lh / 2);
            pop.box.addChild(leg, 2);
        }
        var fr = SHArt.sprite(P[0], sc);
        fr.setPosition(r.x, r.y);
        pop.box.addChild(fr, 5);
        var W, H, cv, n, j;
        if (src.grid) { W = src.grid.W; H = src.grid.H; } else { W = src.pic.w; H = src.pic.h; }
        if (W > 256 || H > 256) return null;
        var hole = G.bb_hole, pw = (hole[2] - hole[0]) * sc, ph = pw * H / W;
        var hcx = x0 + (hole[0] + hole[2]) * 0.5 * sc, hcy = yTop - (hole[1] + hole[3]) * 0.5 * sc;
        cv = SHCanvas.create(pop.box, 4, THUMB, W, H);
        cv.place(hcx - pw / 2, hcy - ph / 2, pw, ph);
        var u = cv.u32;
        if (src.grid) {
            var g = src.grid, lut = src.lut;
            for (j = 0, n = W * H; j < n; j++) { var v = g.id[j]; u[j] = v ? lut[(v << 4) | (g.sh[j] >> 4)] : 0; }
        } else {
            var pal = src.pic.pal, d = src.pic.data;
            for (j = 0, n = W * H; j < n; j++) {
                var c = d[j];
                u[j] = c ? SHCanvas.rgba(pal[c - 1][0], pal[c - 1][1], pal[c - 1][2], 255) : 0;
            }
        }
        cv.markRows(0, H - 1);
        cv.flushNoGL();
        pop._thumb = cv;
        var od = pop.onDispose;                     // gỡ tranh TRƯỚC khi gỡ layer popup (Pop.close; sau đó node đã bị JSB nhả)
        pop.onDispose = function () { cv.destroy(); if (od) od(); };
        return cv;
    }

    function pop(owner, key, o) {
        SHArt.need('pop');
        return new SHUi.Pop(owner, key, o);
    }

    /**
     * LEVEL COMPLETE: +reward xu, CLAIM x3 (rewarded) -> CHỈ số thưởng đếm lên x3 (chưa bay xu), CONTINUE -> o.onContinue(p):
     * bàn cho xu bay về ví MỘT lần (anh 15/11: "xem video xong nên x3 ở tiền thôi, ấn claim mới nhận"). Khung nới WIN_GROW
     * xuống + cả khối dời lên nửa đó (mockup: CONTINUE chạm viền dưới khung).
     */
    var WIN_GROW = 90, WIN_CONT_K = 1.16;     // CONTINUE to hơn mockup 16 % (anh 15/11 "nút continue cho to hơn xíu")
    /**
     * Pháo hoa chúc mừng popup LEVEL COMPLETE (anh 15/11 "popup thêm pháo hoa vui tươi chúc mừng"; art sh_fw nhóm 'fw', nạp
     * lúc mở / nhả lúc đóng): lớp riêng TRÊN khung, chỉ nổ ở dải băng / hai bên / vùng tranh (dy >= +300 so tâm khung) ->
     * không che giá thưởng + 2 nút. Màn đầu WIN_FW = [x, dy, bán kính, độ bay lên, trễ], rồi cứ WIN_FW_GAP giây một chùm ở
     * một chỗ ngẫu nhiên trong WIN_FW (lệch ±40 px).
     */
    var WIN_FW = [[190, 660, 240, 220, 0.1], [890, 640, 240, 240, 0.25], [540, 790, 210, 260, 0.45], [110, 330, 220, 200, 0.65],
                  [970, 380, 220, 200, 0.85], [300, 540, 200, 0, 1.05], [780, 560, 200, 0, 1.25], [170, 780, 190, 240, 1.45],
                  [910, 790, 190, 240, 1.6]];
    var WIN_FW_GAP = 0.55;     // máy 16/11: r 130-160 + 1 chùm / 0,75 s trông nhỏ, thưa -> r ~x1,5, mỗi nhịp 1-2 chùm
    function winFireworks(p, owner) {
        if (!SHArt.GEO.fw || !SHFx.firework) return;
        var fwN = new cc.Node(), cy = p.box.getPositionY(), top = owner.HH - 90, i;
        p.layer.addChild(fwN, 2);
        function at(x, dy, r, rise, d) { SHFx.firework(fwN, x, Math.min(top, cy + dy), 0, { r: r, rise: rise, delay: d }); }
        for (i = 0; i < WIN_FW.length; i++) at(WIN_FW[i][0], WIN_FW[i][1], WIN_FW[i][2], WIN_FW[i][3], WIN_FW[i][4]);
        fwN.runAction(cc.repeatForever(cc.sequence(cc.delayTime(WIN_FW_GAP), cc.callFunc(function () {
            for (var n = Math.random() < 0.45 ? 2 : 1; n > 0; n--) {
                var w = WIN_FW[Math.floor(Math.random() * WIN_FW.length)];
                at(w[0] + (Math.random() - 0.5) * 80, w[1] + (Math.random() - 0.5) * 80, w[2] * (0.85 + Math.random() * 0.2), w[3],
                   n > 1 ? 0.18 : 0);
            }
        }))));
    }

    function win(owner, o) {
        SHArt.need('fw');
        var p = pop(owner, 'win_panel', { closable: false, onClose: function () { SHArt.drop('fw'); } });
        p.grow(WIN_GROW);
        p.box.setPositionY(p.box.getPositionY() + WIN_GROW * 0.5);
        billboard(p, 'win_bb', ['win_leg0', 'win_leg1'], { pic: o.pic });
        p.art('win_rib', 8, 'rib_complete2');      // dải ĐỎ (sh_rib2): dải vàng cũ lẫn viền vàng khung = "2 dải đè nhau" (anh 15/11)
        var fly = p.art('win_fly', 9);
        fly.runAction(cc.repeatForever(cc.sequence(cc.moveBy(0.9, cc.p(0, 10)), cc.moveBy(0.9, cc.p(0, -10)))));
        p.coinsN = p.art('win_coins', 6);           // chồng xu: chỗ xu bay ra khi CONTINUE
        var lb = p.text('win_coins', '+' + o.reward);
        var cl = p.button('win_claim', function () { if (!p.claimed) o.onClaim(p, lb); });
        p.button('win_continue', function () { if (!p.going) { p.going = true; o.onContinue(p); } }, { k: WIN_CONT_K });
        p.claimBtn = cl;
        p.coinLabel = lb;
        SHFx.confetti(p.layer, 540, SHArt.sy(330, 'C', owner.HH), 30, 22, 380, 0.3);
        winFireworks(p, owner);
        return p.open();
    }

    /** RUNWAY FULL: mode 'lose' (hồi sinh sau khi kẹt) / 'slot' (chạm lúc đường lăn đầy -> mua chỗ). */
    function revive(owner, o) {
        var p = pop(owner, 'rev_panel', { closable: o.mode === 'slot', tapClose: o.mode === 'slot', onClose: o.onClose });
        p.art('rev_illu', 3);
        p.art('rev_rib', 8);
        p.text('rev_body', SHText.revive_body);
        p.button('rev_free', function () { o.onFree(p); });
        p.button('rev_coin', function () { o.onCoins(p); });
        p.text('rev_cost', SHText.num(o.cost));
        if (o.mode === 'slot') {
            // nút chữ "NO THANKS" cùng chỗ / cỡ chữ GIVE UP (art chỉ có chữ GIVE UP)
            var g = p.button('rev_giveup', function () { o.onGiveUp(p); });
            g.node.setVisible(false);
            g.node.isVisible = function () { return true; };
            var t = SHArt.label(SHText.slot_close, 40);
            t.setPosition(g.x, g.y);
            p.box.addChild(t, 9);
        } else p.button('rev_giveup', function () { o.onGiveUp(p); });
        return p.open();
    }

    /** LEVEL FAILED: tranh cát còn lại, TRY AGAIN / HOME. */
    function fail(owner, o) {
        var p = pop(owner, 'fail_panel', { closable: false });
        billboard(p, 'fail_bb', ['fail_leg0', 'fail_leg1'], { grid: o.grid, lut: o.lut });
        p.art('fail_rib', 8);
        p.art('fail_cloud', 7);
        p.art('fail_plane', 6);
        p.text('fail_body', SHText.fail_body);
        p.button('fail_retry', function () { p.close(); o.onRetry(); });
        p.button('fail_home', function () { p.close(); o.onHome(); });
        return p.open();
    }

    /**
     * NEW BOOSTER: icon (+ tia sáng) + số lượt tặng + tranh minh hoạ + mô tả, GOT IT. Anh 17/11 ("ánh sáng phía sau lệch, trống
     * ở giữa nhìn rất xấu"; "ấn nhận chưa có action icon từ popup nhảy về khu booster"):
     *   - tia sáng TÂM = tâm icon; tia tròn fx_rays_round thì quay, chưa có art (chỉ fx_rays bầu dục cắt mockup — quay là lệch
     *     dáng) thì đứng yên, chỉ thở nhẹ;
     *   - mỗi đạo cụ một tranh (búa illu_booster, đũa illu_wand, cầu vồng illu_rainbow);
     *   - onGot(p) (bàn chơi): GOT IT -> icon bay về ô đạo cụ (SHBoard._boostFly); không có thì chỉ đóng. p.icon = icon.
     */
    var BOOST_ILLU = { hammer: 'illu_booster', wand: 'illu_wand', rainbow: 'illu_rainbow' };
    var RAYS_ROUND_K = 1.1;      // fx_rays_round 680 px x 1,1 ~ bề ngang fx_rays cũ (751 px)
    function booster(owner, kind, count, onOk, onGot) {
        var p = pop(owner, 'boost_panel', { onClose: onOk });
        var ic = p.icon = p.art('boost_icon', 4, boostFrame(kind));
        var round = SHArt.has('fx_rays_round'), rays = p.art('boost_rays', 2, round ? 'fx_rays_round' : null);
        rays.setPosition(ic.getPositionX(), ic.getPositionY());
        if (round) {
            rays.setScale(rays.getScale() * RAYS_ROUND_K);
            rays.runAction(cc.repeatForever(cc.rotateBy(8, 360)));
        }
        else {
            var rs = rays.getScale();
            rays.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(1.1, rs * 1.06).easing(cc.easeSineInOut()),
                                                        cc.scaleTo(1.1, rs * 0.96).easing(cc.easeSineInOut()))));
        }
        p.art('boost_badge', 5);
        p.text('boost_count', String(count));
        p.art('boost_rib', 8);
        var il = artName(BOOST_ILLU[kind]);
        if (SHArt.has(il)) p.art('boost_illu', 3, il);
        p.text('boost_desc', SHText.boost_desc[kind]);
        p.button('boost_ok', function () {
            if (p._closing) return;
            if (onGot) onGot(p); else p.close();
        });
        return p.open();
    }

    /**
     * GET MORE (hết lượt đạo cụ): FREE (xem quảng cáo) giữ đúng mockup; thêm nút xu cùng kiểu nút xu của popup hồi sinh
     * ngay dưới (anh chốt quyết định 5: 300 / 300 / 900 xu hoặc quảng cáo) -> khung nới xuống. Máy bay cầu vồng (anh 16/11
     * "giải thích thật dễ hiểu"): TRANH giải thích to (illu_rainbow, rộng MORE_ILLU_W) thay icon ở cùng chỗ, dấu + ở góc
     * dưới-phải tranh — p.icon = tranh (icon bay về ô đạo cụ xuất phát từ đó).
     */
    var MORE_ILLU_W = 640, MORE_ILLU_DY = 18;     // lòng khung GET MORE ~660 px
    function noBoost(owner, kind, cost, o) {
        var p = pop(owner, 'more_panel', { onClose: o.onClose });
        var DY = 185;
        p.grow(DY);
        p.art('more_rib', 8);
        p.button('more_close', function () { p.closeFx(); }, { z: 10 });   // trên ruy băng (anh 15/11: nút đóng bị đè)
        if (kind === 'rainbow') {
            var il = p.icon = p.art('more_icon', 4, artName('illu_rainbow')), ics = il.getContentSize();
            il._sx = il._sy = MORE_ILLU_W / Math.max(1, ics.width);
            il.setScale(il._sx);
            il.setPositionY(il.getPositionY() - MORE_ILLU_DY);
            var pl = p.art('more_plus', 5, 'badge_plus');
            pl.setPosition(il.getPositionX() + MORE_ILLU_W * 0.4, il.getPositionY() - ics.height * il._sy * 0.36);
        } else {
            p.icon = p.art('more_icon', 4, boostFrame(kind));
            p.art('more_plus', 5, kind === 'wand' ? 'badge_wand_plus1' : 'badge_plus');
        }
        p.text('more_body', SHText.fmt(SHText.more_body, SHText.boost_name[kind]));
        p.button('more_free', function () { o.onFree(p); });
        var F = SHArt.rel('more_free', 'more_panel'), C = SHArt.pos('rev_coin');
        var cb = p.buttonAt(C[0], F.x, F.y - DY, C[3], function () { o.onCoins(p); });
        var T = SHArt.TEXT.rev_cost, R = SHArt.pos('rev_coin');
        var lb = SHArt.label(SHText.num(cost), T[2]);
        lb.setPosition(cb.x + (T[0] - R[1]), cb.y - (T[1] - R[2]));
        p.box.addChild(lb, 8);
        return p.open();
    }

    /** SETTINGS: nhạc / tiếng / rung (lưu SHSave). Anh 15/11: bỏ nút Privacy (khung thu SET_SHRINK, cả khối dời xuống nửa đó). */
    var SET_SHRINK = 175;
    function settings(owner) {
        var p = pop(owner, 'set_panel');
        var S = SHSave.get().set;
        p.grow(-SET_SHRINK);
        p.box.setPositionY(p.box.getPositionY() - SET_SHRINK * 0.5);
        p.art('set_rib', 8);
        p.button('set_close', function () { p.closeFx(); }, { z: 10 });   // trên ruy băng (anh 15/11: dải băng đè nút X)
        var keys = ['music', 'sound', 'vibrate'];
        for (var i = 0; i < keys.length; i++) {
            (function (k, i) {
                p.art('set_row' + i, 2);
                p.art('set_ico_' + k, 4);
                p.art('set_txt_' + k, 4);
                var b = p.button('set_tog_' + k, function () {
                    S[k] = !S[k];
                    SHSave.flush();
                    p.reskin(b, S[k] ? 'toggle_on' : 'toggle_off');
                    if (k === 'music') SHSound.music(S[k]);
                    if (k === 'vibrate' && S[k]) SHSound.vibrate('full');
                }, { frame: S[k] ? 'toggle_on' : 'toggle_off' });
            })(keys[i], i);
        }
        return p.open();
    }

    /**
     * SELECT LEVEL (anh 13/11 khuya: bỏ dãy 5 máy bay sảnh, thêm nút chọn màn — art Codex vòng ui5; 15/11 "vừa bé, xấu": cả
     * khung phóng LVL_K, ruy băng chữ nướng rib_select): lưới GEO.lv (4 x 5 ô /
     * trang, tâm VIỀN ô c0 + step, y xuống) — màn đã qua = ô xanh có tích, màn đang tới = ô xanh lá (thở), màn sau = ô khoá.
     * Chạm ô đã mở -> o.onGo(lv). Số trang = đủ cho max(o.level, o.max); mở đúng trang có màn đang tới; mũi tên + chấm trang.
     */
    var LVL_K = 1.15;
    var LV_DOTS = 7, LV_ARROW_GAP = 82;          // tối đa 7 chấm; tâm mũi tên cách chấm ngoài cùng >= 82 px (mũi tên 89 px + chấm 31)
    var LV_NUM_W = 124, LV_DONE_K = 0.86, LV_DONE_DX = -6, LV_DONE_DY = 9;   // đo script trên lv_tile_done (tích x 107-148, y 88-119)
    var LV_TICK = [143, 124];    // tâm lv_tick trong khung ô 157 x 139 (tích cũ ở 127, 107 -> thấp + phải hơn, lòi khỏi góc)
    function levels(owner, o) {
        var p = pop(owner, 'lvl_panel', { scale: LVL_K }), G = SHArt.GEO.lv, PP = SHArt.pos('lvl_panel'), per = G.per;
        var cur = Math.max(1, o.level | 0), pages = Math.max(1, Math.ceil(Math.max(cur, o.max | 0) / per));
        var page = Math.min(pages - 1, Math.floor((cur - 1) / per)), tiles = [], dots = [], i;
        function rx(x) { return x - PP[1]; }
        function ry(y) { return -(y - PP[2]); }
        p.art('lvl_rib', 8, 'rib_select');          // chữ SELECT LEVEL nướng sẵn uốn theo vòm (anh 15/11: "text chưa uốn theo slot")
        p.button('lvl_close', function () { p.close(); }, { z: 10 });     // trên đuôi ruy băng (mockup)
        var prev = p.button('lvl_prev', function () { show(page - 1); });
        var next = p.button('lvl_next', function () { show(page + 1); });
        // chấm trang: giữa hai chấm mẫu của mockup, cách nhau GEO.lv.dot; nhiều trang thì chỉ LV_DOTS chấm (cửa sổ quanh trang
        // đang xem) và hai mũi tên lùi ra ngoài dãy chấm (anh 17/11: "dãy chấm bị 2 đầu mũi tên đè" ở màn 104 = 6 trang)
        var D0 = SHArt.pos('lvl_dot_on'), D1 = SHArt.pos('lvl_dot_off'), dcx = (D0[1] + D1[1]) * 0.5;
        var nd = pages > 1 ? Math.min(pages, LV_DOTS) : 0, half = (nd - 1) * 0.5 * G.dot;
        for (i = 0; i < nd; i++) {
            dots.push({ on: p.art('lvl_dot_on', 6), off: p.art('lvl_dot_off', 6) });
            var dx = rx(dcx + (i - (nd - 1) * 0.5) * G.dot);
            dots[i].on.setPositionX(dx);
            dots[i].off.setPositionX(dx);
        }
        var AP = SHArt.pos('lvl_prev'), AN = SHArt.pos('lvl_next');
        prev.x = rx(Math.min(AP[1], dcx - half - LV_ARROW_GAP));
        next.x = rx(Math.max(AN[1], dcx + half + LV_ARROW_GAP));
        prev.node.setPositionX(prev.x);
        next.node.setPositionX(next.x);
        function tile(k, lv) {
            var st = lv < cur ? 'done' : lv === cur ? 'cur' : 'lock', off = G.off[st];
            var cx = G.c0[0] + (k % G.cols) * G.step[0], cy = G.c0[1] + Math.floor(k / G.cols) * G.step[1];
            var sep = st === 'done' && SHArt.has('lv_tile_blue') && SHArt.has('lv_tick');   // ô trơn + tích riêng (Codex 17/11)
            var b = p.buttonAt(sep ? 'lv_tile_blue' : 'lv_tile_' + st, rx(cx - off[0]), ry(cy - off[1]), 1, st === 'lock' ? null : function () {
                p.close();
                o.onGo(lv);
            }, { sound: st === 'lock' ? null : 'button' });
            var n = b.node, cs = n.getContentSize();
            if (n.setCascadeOpacityEnabled) n.setCascadeOpacityEnabled(true);
            // vùng chạm = viền ô (không gồm dấu tích lòi ra)
            b.x = rx(cx); b.y = ry(cy); b.w = G.rim[0]; b.h = G.rim[1];
            if (st !== 'lock') {
                // anh 17/11 "số đặt giữa ô, nút tích đặt thấp xuống và lệch phải hơn, tích đặt cao hơn số": ô trơn lv_tile_blue,
                // số giữa ô đủ cỡ (3 chữ số thu cho vừa LV_NUM_W), tích lv_tick ĐÈ lên số ở góc dưới-phải (LV_TICK, px khung ô,
                // y xuống). Chưa có art: ô cũ nướng tích -> số thu + nhích lên cho khỏi đè tích.
                var N = st === 'cur' ? G.num_cur : G.num, l = SHArt.label(String(lv), N[2]), dn = st === 'done' && !sep;
                if (l.setCascadeOpacityEnabled) l.setCascadeOpacityEnabled(true);
                var k = Math.min(dn ? LV_DONE_K : 1, LV_NUM_W / Math.max(1, l.textW()));
                l.setScale(k);
                l.setPosition(cs.width * 0.5 + off[0] + N[0] + (dn ? LV_DONE_DX : 0), cs.height * 0.5 - off[1] - N[1] + (dn ? LV_DONE_DY : 0));
                n.addChild(l, 1);
                if (sep) {
                    var tk = SHArt.sprite('lv_tick', 1);
                    tk.setPosition(LV_TICK[0], cs.height - LV_TICK[1]);
                    n.addChild(tk, 2);
                }
            }
            SHFx.popIn(n, 0.08 + k * 0.012, 0.7, 1);
            if (st === 'cur') n.runAction(cc.sequence(cc.delayTime(0.5 + k * 0.012), cc.callFunc(function () {
                SHFx.breathe(n, 1, 1.06, 0.6);
            })));
            return b;
        }
        function show(pg) {
            page = Math.max(0, Math.min(pages - 1, pg));
            for (var j = 0; j < tiles.length; j++) {
                var q = p.buttons.indexOf(tiles[j]);
                if (q >= 0) p.buttons.splice(q, 1);
                if (tiles[j].node.getParent()) tiles[j].node.removeFromParent(true);
            }
            tiles = [];
            for (j = 0; j < per; j++) tiles.push(tile(j, page * per + j + 1));
            prev.node.setVisible(page > 0);
            next.node.setVisible(page < pages - 1);
            var w0 = Math.max(0, Math.min(pages - nd, page - Math.floor(nd / 2)));
            for (j = 0; j < dots.length; j++) {
                dots[j].on.setVisible(w0 + j === page);
                dots[j].off.setVisible(w0 + j !== page);
            }
        }
        show(page);
        return p.open();
    }

    /**
     * Bảng cheat (CHỈ gói test, SHCheat.on()) — anh 15/11 "Gui cheat làm cho đẹp và thân thiện": ruy băng CHEAT MENU (sh_rib2),
     * nút X ở góc như SETTINGS, bộ chọn màn trên tấm set_row (◀ LEVEL n ▶ = ±1; −10 / PLAY / +10), mỗi tiện ích một tấm: icon +
     * chữ + nút (ADD +xu / +đạo cụ: loé + số bay lên tại nút, popup không đóng); trong màn thêm thắng ngay + công tắc bot.
     * Khung cao theo số tấm (CH), mép trên giữ chỗ cũ, cả khối canh giữa lại.
     * o: {level, inGame, botOn, onGo(level), onCoins(), onBoost(), onWin(), onBot()}
     */
    var CH = { lv: 200, play: 355, row0: 495, step: 170, foot: 120, plate: [0.95, 0.78] };
    function cheat(owner, o) {
        var P = SHArt.pos('cheat_panel'), T = P[6] / 2, lv = Math.max(1, o.level | 0), rows = [], i;
        var p = pop(owner, 'cheat_panel');
        function plate(y) {
            var s = SHArt.sprite('set_row', 1);
            s.setScale(CH.plate[0], CH.plate[1]);
            s.setPosition(0, y);
            p.box.addChild(s, 2);
        }
        function icon(frame, x, y, size) {
            var s = SHArt.sprite(frame, 1), cs = s.getContentSize();
            s.setScale(size / Math.max(cs.width, cs.height));
            s.setPosition(x, y);
            p.box.addChild(s, 4);
        }
        function text(str, x, y, size, o2) {
            var t = SHArt.label(str, size, o2);
            if (t.setCascadeOpacityEnabled) t.setCascadeOpacityEnabled(true);
            t.setPosition(x, y);
            p.box.addChild(t, 7);
            return t;
        }
        function btn(frame, x, y, sc, str, size, cb, hitH) {
            var b = p.buttonAt(frame, x, y, sc, cb);
            if (hitH) b.h = Math.max(b.h, hitH);
            if (str) text(str, x, y + 3, size);
            return b;
        }
        function cheer(b, str) {                    // loé + số bay lên tại nút vừa bấm
            SHFx.pop(p.box, 'fx_burst', b.x, b.y, 11, 0.3, 1.3, 0.35, 40);
            var t = text(str, b.x, b.y + 50, 44, { color: [255, 222, 80] });
            t.runAction(cc.sequence(cc.spawn(cc.moveBy(0.75, cc.p(0, 80)).easing(cc.easeOut(2)),
                                             cc.sequence(cc.delayTime(0.4), cc.fadeOut(0.35))), cc.removeSelf()));
        }

        rows.push({ ic: ['coin'], t: SHText.cheat_coins, b: SHText.cheat_add,
                    cb: function (b) { o.onCoins(); cheer(b, '+10,000'); } });
        rows.push({ ic: [boostFrame('hammer'), boostFrame('wand'), boostFrame('rainbow')], t: SHText.cheat_boost, b: SHText.cheat_add,
                    cb: function (b) { o.onBoost(); cheer(b, '+5'); } });
        if (o.inGame) {
            rows.push({ ic: ['illu_flyplane'], t: SHText.cheat_win, b: SHText.cheat_win_btn, cb: function () { p.close(); o.onWin(); } });
            rows.push({ ic: ['btn_gear'], t: SHText.cheat_bot, tog: true });
        }
        var H = CH.row0 + CH.step * (rows.length - 1) + CH.foot;
        p.grow(H - P[6]);
        p.box.setPositionY(p.box.getPositionY() + (H - P[6]) * 0.5);

        var rb = SHArt.sprite('rib_cheat', 1);
        rb.setPosition(0, T - 22);
        p.box.addChild(rb, 8);
        p.buttonAt('btn_close', P[5] / 2 - 34, T - 22, 0.85, function () { p.closeFx(); }, { z: 10 });

        // chọn màn: ◀ LEVEL n ▶ (±1) trên tấm, dưới là −10 / PLAY / +10
        var y0 = T - CH.lv;
        plate(y0);
        var lvl = text(SHText.fmt(SHText.level, lv), 0, y0 + 2, 62);
        function setLv(v) {
            lv = Math.max(1, v);
            lvl.setText(SHText.fmt(SHText.level, lv));
            SHFx.pulse(lvl, 1, 1.12);
        }
        btn('lv_arrow_l', -300, y0, 1.25, null, 0, function () { setLv(lv - 1); }, 120);
        btn('lv_arrow_r', 300, y0, 1.25, null, 0, function () { setLv(lv + 1); }, 120);
        var y1 = T - CH.play;
        btn('btn_blue_blank', -280, y1, 0.46, '-10', 38, function () { setLv(lv - 10); }, 92);
        btn('btn_green_blank', 0, y1, 0.5, SHText.cheat_go, 46, function () { p.close(); o.onGo(lv); });
        btn('btn_blue_blank', 280, y1, 0.46, '+10', 38, function () { setLv(lv + 10); }, 92);

        // tiện ích: icon | chữ | nút (công tắc cho bot)
        for (i = 0; i < rows.length; i++) {
            (function (R, y) {
                plate(y);
                for (var j = 0; j < R.ic.length; j++) {
                    icon(R.ic[j], -300 + (j - (R.ic.length - 1) / 2) * 40, y, R.ic.length > 1 ? 72 : 96);
                }
                text(R.t, -212, y + 2, 38, { ax: 0 });
                if (!R.tog) {
                    var b = btn('btn_green_blank', 262, y, 0.34, R.b, 36, function () { R.cb(b); });
                    return;
                }
                var on = !!o.botOn, t = p.buttonAt(on ? 'toggle_on' : 'toggle_off', 262, y, 0.72, function () {
                    t.on = false;                   // một lần: gạt xong đóng popup (bot chạy / dừng ngay khi về bàn)
                    on = !on;
                    p.reskin(t, on ? 'toggle_on' : 'toggle_off');
                    o.onBot();
                    p.layer.runAction(cc.sequence(cc.delayTime(0.3), cc.callFunc(function () { p.closeFx(); })));
                });
            })(rows[i], T - CH.row0 - CH.step * i);
        }
        return p.open();
    }

    return { win: win, revive: revive, fail: fail, booster: booster, noBoost: noBoost, settings: settings, levels: levels, cheat: cheat,
             billboard: billboard, boostFrame: boostFrame, artName: artName };
})();

/** Nút cheat chỉ ở gói test (chuỗi gói nướng cứng trong APK, bản app khác không bao giờ thấy dù chung phần game CDN). */
var SH_CHEAT_PKGS = ['com.app.test', 'com.app.test.portrait'];
var SHCheat = {
    COINS: 10000, BOOST: 5,
    on: function () {
        if (SHCheat._force !== undefined) return SHCheat._force;
        var pkg = '';
        try { pkg = typeof NativeUtils !== 'undefined' && NativeUtils.getPackageNameJS ? NativeUtils.getPackageNameJS() : ''; } catch (e) { pkg = ''; }
        return SH_CHEAT_PKGS.indexOf(pkg) >= 0;
    }
};
