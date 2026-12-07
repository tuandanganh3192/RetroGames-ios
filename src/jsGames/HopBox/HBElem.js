// FILE: src/jsGames/HopBox/HBElem.js
/**
 * Phần tử bàn đợt 3 của Chick Carton (màn 31-150, lộ trình iOS; luật ở HBCore - KHÔNG sửa lõi): lớp HIỂN THỊ + hoạt cảnh theo sự
 * kiện lõi, nạp SAU HBBoard (mở rộng HBBoard.prototype, HBBoard gọi qua móc _pinataPrep / _makeStone / _elemTray / _makeTower /
 * _elemBoard / _elemEvent / _syncClips / _pinataWin).
 *
 *   Pinata 31   bé meta (lõi: cờ thứ 8) đặt 1 con / màn vào ô trống TRƯỚC khi dựng lõi (PinataController.ApplyPinataCfg + GetEmptyCells);
 *               khay nào cũng nhận, không tính tiến độ; thắng -> "Pinata Party! Pick one!" (3 pinata treo, chọn 1, QC "Open All")
 *   Combine 50  nút buộc gỗ + dây (kit combine_clip_h / _v) giữa 2 khay ghép kề nhau; nhóm tách (sự kiện unbind) -> dây đứt, nút rơi
 *   Lock 70     xích lặp (chain_tile) ngang qua khay + ổ khoá tim (lock_padlock) ghi số chìa còn thiếu; bé mang chìa (key_<màu>);
 *               sự kiện key -> chìa bay 0,36 s (KeyLockFlyDuration) tới ổ, đủ chìa -> vòng sáng, ổ bật, xích rơi
 *   Tower 90    silo trong bàn (tower_silo, mũi tên 4 phía vẽ sẵn), gà kế tiếp ló cửa, số còn lại; nhả từ cả 4 ô kề (lõi)
 *   Star 110    viền vàng khắc sao (star_rim, lớp phủ khay) + sao gắn bé sao (star_badge_on_chick)
 *   Frozen 130  băng phủ khay 3 nấc (ice_3 / ice_2 / ice_1 theo băng còn) + bông tuyết + số; sự kiện ice -> nứt / vỡ (fx_ice_shards)
 *   Stone 150   khối đá (stone, autotile như thân khay, KHÔNG có khay dưới) + dấu mũi tên 4 hướng; kéo được, không nhận bé
 */
var HBElem = (function () {
    // pinata_level 31, pinata_level_stage 3 (CFG common): lịch = bộ đếm PinataDataManager trong hồ sơ (HBMeta.pinataWin, QA_31_450
    // #2) - màn chính chờ ở P.pin.pend, nút Journey ở P.pin.pj (đợt P.pin.pjp); không màn giới thiệu phần tử / màn chơi thử
    var PIN = HBMeta.PIN;
    // activity_tbpinata_reward_less (nhóm "less" của máy anh): [trọng số, thưởng]
    var PIN_REWARD = [[3, { magnet: 1 }], [5, { shrinker: 1 }], [25, { coin: 20 }], [25, { coin: 25 }], [35, { coin: 10 }], [7, { claw: 1 }]];

    function pinataOn(level, lv, opt) {
        if (!lv || lv.intro || (opt && opt.trial)) return false;
        var P = HBSave.get();
        if (opt && opt.theme === 'journey') return HBMeta.pinataAt(P, 0, opt.jn | 0, P.jr ? P.jr.p : 0);
        return HBMeta.pinataAt(P, level, 0, 0);
    }
    function roll(rnd) {
        var tot = 0, i, r;
        for (i = 0; i < PIN_REWARD.length; i++) tot += PIN_REWARD[i][0];
        r = (rnd === undefined ? Math.random() : rnd) * tot;
        for (i = 0; i < PIN_REWARD.length; i++) { r -= PIN_REWARD[i][0]; if (r < 0) return PIN_REWARD[i][1]; }
        return PIN_REWARD[PIN_REWARD.length - 1][1];
    }

    /**
     * Bố cục Pinata Party (đơn vị box, khung popup_panel 920 x 1000): LÒNG kem khung đo trên ảnh (vành trái 44, phải 46, trên 44,
     * dưới 54 px ảnh = px box vì 9-slice tỉ lệ 1) -> lòng x -416..414, đáy -446. Từ dưới lên: nút cách đáy lòng G, hàng thưởng cách
     * nút G, hàng pinata cách hàng thưởng G (anh 26/11 "2 button vừa không đều nhau, vừa lệch và tràn ra ngoài mép, sửa lại cho
     * cân đối"; "nút collect all cũng tràn đè mép dưới"). Hai nút (Open All cầu vồng + Collect kem) CÙNG cỡ hộp alpha btnW x
     * (btnW x tỉ lệ hộp alpha ảnh cầu vồng), đối xứng qua tâm khung, khe btnGap; chữ 2 nút cùng cao chữ hoa cap.
     */
    /*
     * Giá treo B (anh 26/11 "B nhé": cành cây + lá + hoa cúc + dây thừng, Codex pinata_rack) - đúng mockup duyệt
     * (hopbox-tmp/pinata/xem/mock_rack_b2_*.png): khoảng G 38, pinata cách 250, móc J của giá đi QUA vòng pinata (pinata bản
     * sạch không dây trên vòng, không hạt giấy - anh "cạnh con pinata có 3 hạt giấy trông giả quá"). Số đo ảnh giá (phần ảnh):
     * rk.hk = tâm x 3 móc, rk.bot = đáy móc (y xuống); giá rộng sao cho khoảng móc = khoảng pinata, đáy móc = điểm treo pinata
     * (dòng pinPv ảnh pinata = đáy móc trong vòng, đo mockup: 88 / 358), tâm ngang = nửa đường "cụm móc khớp cụm pinata" và
     * "hộp alpha giữa lòng khung" (inC). pinFW = bề ngang KHUNG ảnh pinata treo hiện (= 220 x 280 / 271 hộp alpha bản cũ có hạt
     * giấy - giữ đúng cỡ pinata cũ); pinBot = dòng đáy chân bản cũ (353 / 358: mockup đặt theo nó, bản sạch chân cao hơn 1 dòng
     * ảnh). Pinata đung đưa nhẹ +-sw độ quanh điểm treo (cành đứng yên).
     */
    var PL = { inB: -446, inC: -1, G: 38, xs: [-250, 0, 250], pinFW: 227.31, pinPv: 88 / 358, pinBot: 353 / 358, sw: 4, rewW: 130, tipY: 330,
               btnW: 350, btnGap: 40, allW: 440, cap: 38, stickW: 280,
               rk: { hk: [0.175739, 0.490669, 0.803266], bot: 0.98556 } };
    function bbOf(g, n, def) { var it = HBArt.info(g, n); return it ? { it: it, b: it.bbox || [0, 0, it.w, it.h] } : { it: null, b: def }; }
    function layout() {
        var R = bbOf('pinata', 'btn_pinata_rainbow', [8, 8, 516, 207]), H = bbOf('pinata', 'pinata_big_hang', [4, 43, 234, 352]);
        var Cs = bbOf('meta', 'coin_stack', [10, 10, 287, 258]), L = {};
        L.BH = PL.btnW * (R.b[3] - R.b[1]) / (R.b[2] - R.b[0]);                    // cao hộp alpha nút (cả 2 nút)
        L.BY = PL.inB + PL.G + L.BH / 2;
        L.bx = PL.btnW / 2 + PL.btnGap / 2;                                         // tâm 2 nút: -bx / +bx
        // hàng thưởng: icon (xu: hộp alpha cao rewW x 248 / 297) + "xN" (chữ hoa 0,3 rewW, tâm thấp hơn tâm icon 0,36 rewW)
        L.ih = PL.rewW * (Cs.it ? (Cs.b[3] - Cs.b[1]) / Cs.it.w : 0.835);
        L.RY = L.BY + L.BH / 2 + PL.G + PL.rewW * 0.51 + 3;
        L.PB = L.RY + L.ih / 2 + PL.G;                                              // đáy hộp alpha pinata treo
        var hw = H.it ? H.it.w : 280, hh = H.it ? H.it.h : 358;
        L.pk = PL.pinFW / hw;                                                       // tỉ lệ ảnh pinata treo
        L.pinH = (H.b[3] - H.b[1]) * L.pk;                                          // cao hộp alpha (vòng -> chân)
        L.HY = L.PB + (PL.pinBot - PL.pinPv) * hh * L.pk;                          // điểm treo = đáy móc giá (trục đung đưa)
        // giá: bề rộng khung ảnh Wr, tâm (rx, ry)
        var K = bbOf('pinata', 'pinata_rack', [3, 3, 1026, 219]), kw = K.it ? K.it.w : 1029, kh = K.it ? K.it.h : 222, hk = PL.rk.hk;
        L.rW = (PL.xs[2] - PL.xs[0]) / (hk[2] - hk[0]);
        L.rH = L.rW * kh / kw;
        var hm = (hk[0] + hk[1] + hk[2]) / 3, bc = (K.b[0] + K.b[2]) / 2 / kw;
        L.rx = ((0.5 - hm) * L.rW + PL.inC + (0.5 - bc) * L.rW) / 2;
        L.ry = L.HY + (PL.rk.bot - 0.5) * L.rH;
        return L;
    }

    /**
     * Thưởng r (xu / 1 booster) dạng icon + "xN" trong popup p, tâm (x, y), icon rộng w. from (tâm pinata vỡ): quà BẮN ra từ đó,
     * nảy cung lên rồi rơi về (x, y), đáp nén + nảy, chữ "xN" bật sau khi đáp; không from: nảy tại chỗ sau delay giây.
     */
    function rewardAt(p, r, x, y, w, delay, from) {
        var k, n = null, str = '', coin = !!r.coin;
        if (r.coin) { n = HBArt.ui('coin_stack', w); str = 'x' + r.coin; }
        else for (k = 0; k < HBMeta.BOOSTERS.length; k++) if (r[HBMeta.BOOSTERS[k]]) { n = HBArt.ui('ic_' + HBMeta.BOOSTERS[k], w); str = 'x' + r[HBMeta.BOOSTERS[k]]; }
        if (!n) return null;
        p.add(n, x, y, 8);
        var lb = HBArt.label(str, HBArt.capSize(w * 0.3), { edge: [110, 40, 10] });
        lb.setPosition(x + w * 0.3, y - w * 0.36);
        p.box.addChild(lb, 9);
        var kn = n._sx || 1, d = delay || 0, land = 0.12, N = r.coin || 0;
        lb.setScale(0.2);
        lb.setVisible(false);
        if (from && from.big) {
            // quà chính (anh 26/11 "wow hơn"): vọt lên giữa phóng to + lấp lánh, lơ lửng, rơi về hàng thưởng nảy mạnh, "xN" đếm dần
            var up = cc.p(from.x, from.y + 40);
            n.setPosition(from.x, from.y);
            n.setScale(kn * 0.3);
            n.setVisible(false);
            n.runAction(cc.sequence(cc.delayTime(d), cc.callFunc(function () { n.setVisible(true); HBSound.play('gift'); }),
                cc.spawn(cc.moveTo(0.26, up).easing(cc.easeOut(2.5)), cc.scaleTo(0.26, kn * 1.55).easing(cc.easeBackOut()),
                    cc.sequence(cc.rotateTo(0.13, -10), cc.rotateTo(0.13, 0))),
                cc.callFunc(function () {
                    HBFx.burst(p.box, up.x, up.y, { n: 8, names: ['sparkle', 'star_tiny'], r: w * 1.1, size: w * 0.32, z: 9 });
                    if (HBArt.has('ui', 'glow')) {
                        var g = p.art('ui', 'glow', w * 2, up.x, up.y, 7), kg = g._sx || 1;
                        g.setScale(kg * 0.4);
                        g.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.2, kg).easing(cc.easeOut(2)), cc.sequence(cc.delayTime(0.12), cc.fadeOut(0.3))), cc.removeSelf(true)));
                    }
                }),
                cc.scaleTo(0.1, kn * 1.66, kn * 1.48), cc.scaleTo(0.1, kn * 1.55),
                cc.spawn(cc.moveTo(0.24, cc.p(x, y)).easing(cc.easeIn(2.2)), cc.scaleTo(0.24, kn * 1.05)),
                cc.callFunc(function () { HBSound.play(coin ? 'coin' : 'gift'); }),
                cc.scaleTo(0.06, kn * 1.3, kn * 0.72), cc.scaleTo(0.1, kn * 0.9, kn * 1.14), cc.scaleTo(0.18, kn, kn).easing(cc.easeBackOut())));
            land = d + 0.26 + 0.2 + 0.24 + 0.04;
            lb.runAction(cc.sequence(cc.delayTime(land), cc.callFunc(function () { lb.setVisible(true); }), cc.scaleTo(0.25, 1).easing(cc.easeBackOut()),
                cc.scaleTo(0.08, 1.18), cc.scaleTo(0.12, 1).easing(cc.easeBackOut())));
            if (N > 1) HBFx.countUp(lb, 1, N, 0.45, function (v) { return 'x' + v; }, land);
            return n;
        }
        if (from) {
            n.setPosition(from.x, from.y);
            n.setScale(kn * 0.35);
            n.setVisible(false);
            var T = 0.46;
            n.runAction(cc.sequence(cc.delayTime(d), cc.callFunc(function () { n.setVisible(true); }),
                cc.spawn(cc.jumpTo(T, cc.p(x, y), Math.max(60, from.y - y) * 0.55 + 90, 1), cc.scaleTo(T, kn * 1.02),
                    cc.sequence(cc.rotateTo(T * 0.5, from.x > x ? 14 : -14), cc.rotateTo(T * 0.5, 0))),
                cc.callFunc(function () { HBSound.play(coin ? 'coin' : 'gift'); }),
                cc.scaleTo(0.06, kn * 1.16, kn * 0.84), cc.scaleTo(0.14, kn, kn).easing(cc.easeBackOut())));
            land = d + T + 0.04;
        } else {
            n.setScale(kn * 0.2);
            n.runAction(cc.sequence(cc.delayTime(d), cc.scaleTo(0.3, kn).easing(cc.easeBackOut())));
            land = d + 0.12;
        }
        lb.runAction(cc.sequence(cc.delayTime(land), cc.callFunc(function () { lb.setVisible(true); }), cc.scaleTo(0.25, 1).easing(cc.easeBackOut())));
        return n;
    }
    /** Hạt bay cung (nảy lên rồi rơi - giấy màu / xu / sao bung từ pinata vỡ): ảnh (g, nm) rộng w, từ (x, y) tới (x + dx, y + dy). */
    function fling(p, g, nm, w, x, y, dx, dy, hgt, t, z, dl) {
        if (!HBArt.has(g, nm)) return;
        var q = HBArt.spriteW(g, nm, w), kq = q._sx || 1;
        q.setPosition(x, y);
        q.setRotation(Math.random() * 360);
        q.setScale(kq * 0.4);
        p.box.addChild(q, z || 7);
        var fly = cc.spawn(cc.jumpBy(t, cc.p(dx, dy), hgt, 1), cc.scaleTo(t * 0.25, kq), cc.rotateBy(t, (Math.random() - 0.5) * 720),
            cc.sequence(cc.delayTime(t * 0.62), cc.fadeOut(t * 0.38)));
        if (dl > 0) {
            q.setVisible(false);
            q.runAction(cc.sequence(cc.delayTime(dl), cc.callFunc(function () { q.setVisible(true); }), fly, cc.removeSelf(true)));
        } else q.runAction(cc.sequence(fly, cc.removeSelf(true)));
    }
    var CANDY = ['fx_candy_1', 'fx_candy_2', 'fx_candy_3', 'fx_candy_4', 'fx_candy_5'];
    var CONF = ['confetti_red', 'confetti_yellow', 'confetti_blue', 'confetti_green', 'confetti_pink'];

    /**
     * "Pinata Party! - Pick one!" (I2 pinata_pick_tip / pinata_get_rest_btn / pinata_collect_all; kit pinata/ + chữ title_*): 3 pinata
     * treo trên giá cành cây (pinata_rack), đung đưa nhẹ lệch pha quanh móc; chạm 1 cái -> CÚ ĐẬP (anh 26/11 "làm action đập pinata
     * đã hơn và wow hơn"): gậy (fx_pinata_stick) vung từ phía ngoài vào, 2 cú (dừng hình 60 ms mỗi cú, pinata văng theo hướng đập
     * trên móc rồi bật lại, sao chạm + tiếng whack), cú 2 VỠ: chớp trắng + sóng nổ + tia sáng xoay, khung rung mạnh ngắn, pinata
     * tách 2 nửa văng xoay rơi theo trọng lực rồi mờ, kẹo / giấy màu / sao / xu phun lên cao rồi rơi, quà chính vọt lên giữa phóng
     * to, rơi về hàng thưởng nảy mạnh, "xN" đếm dần (bảng less), cộng ngay. "Open All" (btn_pinata_rainbow + icon QC, gốc
     * pinata_rv_all) mở 2 cái còn lại lệch nhịp; "Collect" / "Collect all" đóng. Bố cục: PL / layout().
     */
    function party(board, s, next) {
        var P = HBSave.get(), p = new HBUi.Pop(board, 920, 1000, { closable: false }), xs = PL.xs, hs = [], opened = 0, i;
        var L = layout(), rs = [roll(), roll(), roll()], HY = L.HY, BY = L.BY;
        p.title(HBText.PIN.TITLE, { size: 64, img: 'title_pinata_party' });
        var tip;
        if (HBArt.has('popup', 'title_pick_one')) {
            var ti = HBArt.info('popup', 'title_pick_one'), bb = ti.bbox || [0, 0, ti.w, ti.h];
            tip = HBArt.spriteW('popup', 'title_pick_one', 500 * ti.w / (bb[2] - bb[0]));
            HBArt.atBBox(tip, 0, PL.tipY, 'popup', 'title_pick_one');
            p.box.addChild(tip, 6);
        } else tip = p.text(HBText.PIN.PICK, HBArt.capSize(46), 0, PL.tipY, { color: HBArt.TEAL, plain: true });
        HBFx.breathe(tip, 0.05, 1.2);
        var btns = { all: null, col: null, col2: null };
        p._pin = { btns: btns, L: L, PL: PL };                      // harness (scene-test layout pinataOne / pinataAll)
        p._lo = BY - L.BH / 2 - 6;                                  // nút dựng sau open: đáy trên dải banner (Pop.clearBanner)
        function grant(r) { HBMeta.grant(P, r); HBSave.flush(); }
        /**
         * Khung rung (tổng dời = 0, về đúng chỗ GỐC): pw 1 = cú đập (nhẹ), 2 = vỡ (mạnh, ngắn). Rung mới dừng rung cũ (Open All vỡ
         * dồn) - chỗ gốc ghi một lần, không lấy chỗ đang rung dở.
         */
        function shakeBox(pw) {
            var b = p.box, a = pw > 1 ? 1 : 0.35;
            if (!p._home) p._home = cc.p(b.getPositionX(), b.getPositionY());
            var h = p._home;
            if (b.stopActionByTag) b.stopActionByTag(4711);
            b.setPosition(h.x, h.y);
            var act = cc.sequence(cc.moveBy(0.025, cc.p(16 * a, -7 * a)), cc.moveBy(0.025, cc.p(-28 * a, 12 * a)), cc.moveBy(0.025, cc.p(20 * a, -9 * a)),
                cc.moveBy(0.025, cc.p(-12 * a, 6 * a)), cc.moveBy(0.025, cc.p(4 * a, -2 * a)), cc.callFunc(function () { if (!p._closing) b.setPosition(h.x, h.y); }));
            if (act.setTag) act.setTag(4711);
            b.runAction(act);
        }
        /** Hình chớp / sóng / sao một lần (ảnh g/n rộng w tại (x, y), nở từ k0 tới k1 trong t giây, mờ dần). */
        function flashFx(g, n, w, x, y, z, k0, k1, t, rot) {
            if (!HBArt.has(g, n)) return null;
            var q = p.art(g, n, w, x, y, z), kq = q._sx || 1;
            q.setScale(kq * k0);
            if (rot) q.setRotation(Math.random() * 360);
            q.runAction(cc.sequence(cc.spawn(cc.scaleTo(t, kq * k1).easing(cc.easeOut(2.5)), cc.sequence(cc.delayTime(t * 0.35), cc.fadeOut(t * 0.65))),
                cc.removeSelf(true)));
            return q;
        }
        /**
         * Đập vỡ pinata i (sau delay giây). Nhịp (giây, từ lúc bắt đầu): gậy hiện + vung ngược lấy đà 0-0,16 -> quật 0,16-0,235 = cú 1
         * (dừng hình 0,06) -> pinata văng 0,12 + bật lại 0,07, gậy giật về rồi quật lần 2 = cú 2 lúc 0,485 (dừng hình 0,06) -> VỠ 0,545.
         * Gậy vung từ phía ngoài: pinata trái từ trái, giữa / phải từ phải (side); gốc quay gậy = tay cầm, dưới-ngoài điểm chạm.
         */
        function burst(i, after, delay) {
            var hd = hs[i];
            if (!hd || hd._open) return;
            hd._open = true;
            opened++;
            var sp = hd._sp, k = sp._sx || 1, x = xs[i], cy = L.PB + L.pinH * 0.4, d = delay || 0, side = x < 0 ? -1 : 1;
            var ix = x + side * PL.pinFW * 0.36, iy = cy + 8;                       // điểm chạm (hông pinata phía gậy)
            sp.stopAllActions();
            // pinata: về thẳng -> cú 1 (nén ngang, dừng hình) -> văng theo hướng đập + bật lại -> cú 2 (nén mạnh, phồng) -> vỡ
            sp.runAction(cc.sequence(cc.delayTime(d), cc.rotateTo(0.16, 0).easing(cc.easeSineOut()), cc.delayTime(0.075),
                cc.callFunc(function () { sp.setScale(k * 0.86, k * 1.08); whack(1); }), cc.delayTime(0.06),
                cc.spawn(cc.rotateTo(0.12, side * 24).easing(cc.easeOut(2.2)), cc.scaleTo(0.12, k * 1.04, k * 0.97)),
                cc.spawn(cc.rotateTo(0.07, side * 10).easing(cc.easeSineIn()), cc.scaleTo(0.07, k)),
                cc.callFunc(function () { sp.setScale(k * 0.8, k * 1.12); whack(2); }), cc.delayTime(0.03),
                cc.scaleTo(0.03, k * 1.22, k * 1.16), cc.callFunc(pop)));
            // gậy: khung xoay sh đặt ở TAY CẦM (gốc quay), ảnh gậy tâm giữa nằm dọc trục khung (đầu gậy hướng vào pinata: vung từ
            // phải thì lật ảnh - neo giữa nên lật không trượt). Góc khung (độ, chiều kim đồng hồ, nhân side): 100 giơ cao, 118 lấy đà,
            // 25 = chạm, 80 giật về; sau cú 2 vung tiếp xuống rồi mờ. Mờ chạy trên CHÍNH ảnh gậy (node không lan độ mờ xuống con)
            if (HBArt.has('pinata', 'fx_pinata_stick')) {
                var sh = new cc.Node(), st = HBArt.spriteW('pinata', 'fx_pinata_stick', PL.stickW), ks = st._sx || 1;
                var hdst = PL.stickW * 0.8, A = 25 * Math.PI / 180, T1 = 0.16 + 0.075 + 0.06 + 0.13 + 0.06 + 0.06;
                st.setScale(-side * ks, ks);
                st.setPosition(-side * PL.stickW * 0.43, 0);
                st.setOpacity(0);
                sh.addChild(st, 0);
                sh.setPosition(ix + side * hdst * Math.cos(A), iy - hdst * Math.sin(A));
                sh.setRotation(side * 100);
                p.box.addChild(sh, 8);
                sh.runAction(cc.sequence(cc.delayTime(d), cc.rotateTo(0.16, side * 118).easing(cc.easeSineOut()),
                    cc.rotateTo(0.075, side * 25).easing(cc.easeIn(2.5)), cc.delayTime(0.06),
                    cc.rotateTo(0.13, side * 80).easing(cc.easeSineOut()), cc.rotateTo(0.06, side * 25).easing(cc.easeIn(2.5)), cc.delayTime(0.06),
                    cc.spawn(cc.rotateTo(0.22, side * -25).easing(cc.easeSineOut()), cc.moveBy(0.22, cc.p(side * 50, -30))), cc.removeSelf(true)));
                st.runAction(cc.sequence(cc.delayTime(d), cc.fadeIn(0.08), cc.delayTime(T1 - 0.08 + 0.06), cc.fadeOut(0.16)));
            }
            /** Cú đập n (1 / 2): tiếng whack, sao chạm + chớp nhỏ tại điểm chạm, vụn giấy văng ngược phía gậy, khung rung nhẹ. */
            function whack(n) {
                HBSound.play('whack', n === 1 ? 1.12 : 0.92);
                if (HBSound.vibrate) HBSound.vibrate(n === 1 ? 20 : 30);
                shakeBox(1);
                flashFx('ui', 'glow', n === 1 ? 180 : 240, ix, iy, 9, 0.3, 1, 0.22);
                flashFx('afx', n === 1 ? 'star_pop_2' : 'star_pop_3', n === 1 ? 150 : 200, ix, iy, 9, 0.5, 1.25, 0.2, true);
                for (var c = 0; c < (n === 1 ? 3 : 5); c++) fling(p, 'fx', CONF[(c + n) % CONF.length], 26 + Math.random() * 12, ix, iy,
                    -side * (60 + Math.random() * 120), -(40 + Math.random() * 80), 50 + Math.random() * 60, 0.45 + Math.random() * 0.2, 9);
            }
            function pop() {
                hd.setVisible(false);
                HBSound.play('pinata_burst');
                if (HBSound.vibrate) HBSound.vibrate(45);
                shakeBox(2);
                // chớp trắng mạnh (đĩa sáng to, nhanh) + sóng nổ (vòng sáng nở rộng) + tia sáng xoay sau cùng
                flashFx('ui', 'glow', 420, x, cy, 9, 0.25, 1.2, 0.28);
                flashFx('popup', 'glow_disc', 300, x, cy, 9, 0.3, 1.0, 0.2);
                flashFx('fx', 'ring_glow', 280, x, cy, 8, 0.3, 2.1, 0.4);
                if (HBArt.has('popup', 'sunburst')) {
                    var ry = p.art('popup', 'sunburst', 430, x, cy, 4), kr = ry._sx || 1;
                    ry.setScale(kr * 0.3);
                    ry.setOpacity(230);
                    ry.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.22, kr * 1.15).easing(cc.easeBackOut()), cc.rotateBy(1.05, 70),
                        cc.sequence(cc.delayTime(0.45), cc.fadeOut(0.6))), cc.removeSelf(true)));
                }
                // 2 nửa pinata: tách ra, văng xoay, rơi theo trọng lực (jumpBy = cung parabol) rồi mờ
                var hh = L.pinH * 0.86, c, a, coin = !!rs[i].coin;
                for (c = 0; c < 2; c++) {
                    var nm = c ? 'fx_pinata_half_r' : 'fx_pinata_half_l';
                    if (!HBArt.has('pinata', nm)) continue;
                    var hi = HBArt.info('pinata', nm), hb = hi.bbox || [0, 0, hi.w, hi.h], kh = hh / (hb[3] - hb[1]);
                    var hf = HBArt.spriteW('pinata', nm, hi.w * kh), sg = c ? 1 : -1, hx = x + sg * (hb[2] - hb[0]) * kh * 0.5;
                    hf.setPosition(hx, L.PB + hh / 2);
                    p.box.addChild(hf, 6);
                    var far = sg === side ? 0.8 : 1.15;                               // nửa phía gậy văng ngắn hơn
                    hf.runAction(cc.sequence(cc.spawn(cc.jumpBy(0.95, cc.p(sg * (150 + Math.random() * 40) * far, -(300 + Math.random() * 60)), 120 + Math.random() * 40, 1),
                        cc.rotateBy(0.95, sg * (150 + Math.random() * 60)), cc.sequence(cc.delayTime(0.55), cc.fadeOut(0.4))), cc.removeSelf(true)));
                }
                // vòi kẹo + giấy màu + sao (+ xu nhỏ nếu thưởng xu): phun cao trong 0,12 s rồi rơi xuống
                for (c = 0; c < 12; c++) {
                    a = (c / 12 - 0.5) * 2.2 + (Math.random() - 0.5) * 0.35;
                    fling(p, 'pinata', CANDY[c % CANDY.length], 46 + Math.random() * 16, x, cy, Math.sin(a) * (110 + Math.random() * 170),
                        -(160 + Math.random() * 180), 250 + Math.random() * 150, 0.95 + Math.random() * 0.3, 9, Math.random() * 0.12);
                }
                for (c = 0; c < 18; c++) {
                    a = (c / 18 - 0.5) * 2.8 + (Math.random() - 0.5) * 0.3;
                    fling(p, 'fx', CONF[c % CONF.length], 32 + Math.random() * 18, x, cy, Math.sin(a) * (130 + Math.random() * 190),
                        -(140 + Math.random() * 220), 200 + Math.random() * 180, 0.9 + Math.random() * 0.35, 9, Math.random() * 0.12);
                }
                for (c = 0; c < 4; c++) fling(p, 'pinata', 'fx_pinata_confetti', 80 + Math.random() * 30, x, cy, (c - 1.5) * 110 + (Math.random() - 0.5) * 30,
                    -(80 + Math.random() * 100), 190 + Math.random() * 90, 0.8 + Math.random() * 0.2, 7);
                for (c = 0; c < 8; c++) {
                    a = Math.random() * Math.PI * 2;
                    fling(p, 'fx', 'star_tiny', 36 + Math.random() * 16, x, cy, Math.cos(a) * 190, Math.sin(a) * 150 - 40, 80, 0.55 + Math.random() * 0.2, 9);
                }
                if (coin) for (c = 0; c < 7; c++) fling(p, 'fx', 'coin_tiny', 42 + Math.random() * 12, x, cy, (Math.random() - 0.5) * 380,
                    -(120 + Math.random() * 160), 230 + Math.random() * 120, 0.85 + Math.random() * 0.25, 9, Math.random() * 0.1);
                var from = cc.p(x, cy);
                from.big = true;
                rewardAt(p, rs[i], x, L.RY, PL.rewW, 0.08, from);
                grant(rs[i]);
                if (after) after();
            }
        }
        function collect() { if (btns.done) return; btns.done = true; p.closeFx(next); }
        /** "Open All": ảnh cầu vồng (mặt xanh tâm cao hơn tâm ảnh 4,5 / 215) + icon QC trái chữ, khối chữ + icon giữa mặt; hộp alpha rộng PL.btnW. */
        function openAllBtn(x, y) {
            var it = HBArt.info('pinata', 'btn_pinata_rainbow'), rb = it.bbox || [0, 0, it.w, it.h], w = PL.btnW * it.w / (rb[2] - rb[0]);
            var hd = new cc.Node(), sp = HBArt.spriteW('pinata', 'btn_pinata_rainbow', w);
            var h = it.h * w / it.w, fy = h * 4.5 / 215, iw = PL.cap * 1.5, gap = h * 0.05;
            hd.setPosition(x, y);
            hd._sx = hd._sy = 1;
            hd.addChild(sp, 0);
            var lb = HBArt.label(HBText.PIN.OPEN_ALL, HBArt.capSize(PL.cap), { edge: HBArt.GREEN_D, w: w * 0.6 });
            var lw = Math.min(lb.inkW ? lb.inkW() * (lb._sx || 1) : w * 0.4, w * 0.6), tot = iw + gap + lw;     // bề ngang MỰC chữ
            lb.setPosition(-tot / 2 + iw + gap + lw / 2, fy);
            hd.addChild(lb, 2);
            if (HBArt.has('popup', 'ad_icon_play_white')) {
                var ai = HBArt.spriteW('popup', 'ad_icon_play_white', iw);
                ai.setPosition(-tot / 2 + iw / 2, fy);
                hd.addChild(ai, 2);
            }
            p.box.addChild(hd, 7);
            if (HBAnim.shine) HBAnim.shine(hd, 'pinata', 'btn_pinata_rainbow', sp, 1);   // vệt sáng trong hình nút (không thở: 2 nút cùng cỡ)
            var b = { node: hd, x: x, y: y, w: w, h: h, on: true, sound: 'button', cb: function () {
                if (!b.on) return;
                b.on = false;
                HBAds.rewarded('pinata_all', function (got) {
                    if (!got) { b.on = true; return; }
                    hd.setVisible(false);
                    if (btns.col) { btns.col.node.setVisible(false); btns.col.on = false; }
                    var dl = 0;
                    // 2 con còn lại đập lệch nhịp 0,36 s (mỗi con một cây gậy riêng); Collect all hiện khi quà con cuối đáp
                    for (var j = 0; j < 3; j++) if (!hs[j]._open) { burst(j, null, dl); dl += 0.36; }
                    btns.col2 = collectBtn('green', PL.allW, 0, HBText.PIN.COLLECT_ALL);
                    HBFx.popIn(btns.col2.node, dl + 1.0, 0.4, 1);
                });
            } };
            p.buttons.push(b);
            return b;
        }
        /** Nút kem / xanh cùng cao hộp alpha L.BH, hộp alpha rộng vw (9-slice: lề trong suốt ảnh co theo tỉ lệ 9-slice). */
        function collectBtn(kind, vw, x, str) {
            var it = HBArt.info('ui', kind === 'cream' ? 'btn_cream' : 'btn_' + kind), w = vw + 16, h = L.BH + 16;
            if (it) {
                var bb = it.bbox || [0, 0, it.w, it.h], mx = it.w - (bb[2] - bb[0]), my = it.h - (bb[3] - bb[1]);
                w = vw / (1 - mx / it.w);
                var kk = Math.min(1, w / it.w);
                h = L.BH + my * kk;
                if (h / it.h < kk) { kk = h / it.h; h = L.BH + my * kk; w = vw + mx * kk; }      // (cao hơn hẹp: lề theo tỉ lệ cao)
            }
            return p.button(kind, w, x, BY, str, collect, { h: h, cap: PL.cap });
        }
        function buttons() {
            if (btns.all || btns.col) return;
            var rest = opened < 3;
            if (rest && HBArt.has('pinata', 'btn_pinata_rainbow')) {
                btns.all = openAllBtn(-L.bx, BY);
                HBFx.popIn(btns.all.node, 0, 0.4, 1);
                btns.col = collectBtn('cream', PL.btnW, L.bx, HBText.PIN.COLLECT);
            } else btns.col = collectBtn('green', PL.allW, 0, HBText.PIN.COLLECT_ALL);
            HBFx.popIn(btns.col.node, 0.08, 0.4, 1);
        }
        for (i = 0; i < 3; i++) (function (i) {
            // nút = holder tỉ lệ 1 (Pop.touch co nút về 0,93 / 1 tuyệt đối) đặt ở ĐIỂM TREO (đáy móc giá trong vòng pinata); ảnh
            // pinata neo đúng điểm đó (dòng pinPv) -> đung đưa nhẹ +-sw độ quanh móc, vòng đi liền pinata, giá đứng yên
            var hd = new cc.Node(), h = HBArt.spriteW('pinata', 'pinata_big_hang', PL.pinFW), it = HBArt.info('pinata', 'pinata_big_hang');
            var bw = (it && it.bbox ? it.bbox[2] - it.bbox[0] : 230) * L.pk, sw = PL.sw, per = 1.1 + 0.12 * i;
            hd.setPosition(xs[i], HY);
            hd._sx = hd._sy = 1;
            hd._sp = h;
            p.box.addChild(hd, 5);
            h.setAnchorPoint(0.5, 1 - PL.pinPv);
            hd.addChild(h, 0);
            h.setRotation(-sw + sw * 2 / 3 * i);
            h.runAction(cc.repeatForever(cc.sequence(cc.rotateTo(per, sw).easing(cc.easeSineInOut()), cc.rotateTo(per, -sw).easing(cc.easeSineInOut()))));
            hs.push(hd);
            p.buttons.push({ node: hd, x: xs[i], y: L.PB + L.pinH / 2, w: bw + 20, h: L.pinH, on: true, sound: 'button', pin: true, cb: function () {
                if (opened > 0) return;
                for (var j = 0; j < p.buttons.length; j++) if (p.buttons[j].pin) p.buttons[j].on = false;
                tip.runAction(cc.fadeOut(0.2));
                burst(i, function () { board.runAction(cc.sequence(cc.delayTime(0.85), cc.callFunc(buttons))); });   // nút hiện lúc quà đáp
            } });
        })(i);
        // giá treo (trên pinata: móc J đi qua vòng) - đứng yên
        if (HBArt.has('pinata', 'pinata_rack')) {
            var rk = HBArt.spriteW('pinata', 'pinata_rack', L.rW);
            rk.setPosition(L.rx, L.ry);
            p.box.addChild(rk, 5);
            p._pin.rack = rk;
        }
        // Back: chưa chọn -> chọn pinata giữa (như chạm); đã chọn -> Collect (không kẹt popup)
        p.onBack = function () {
            if (p._closing || p.closed) return;
            if (opened === 0) { var b0 = p.buttons[1]; if (b0 && b0.on && b0.cb) b0.cb(b0); return; }
            if ((btns.col2 && btns.col2.on) || (btns.col && btns.col.on)) collect();
        };
        p.open();
        return p;
    }

    return { PIN: PIN, PIN_REWARD: PIN_REWARD, PL: PL, pinataOn: pinataOn, roll: roll, party: party };
})();

// ================================================================================== HBBoard: Pinata
/** Màn có pinata: thêm 1 bé pinata (cờ thứ 8) vào ô trống của bản sao lv TRƯỚC khi dựng lõi (ô chọn theo số màn - tất định). */
HBBoard.prototype._pinataPrep = function () {
    this.pinOn = false;
    if (!HBElem.pinataOn(this.level, this.lv, this.opt)) return;
    var cells = HBCore.pinataCells(this.lv);
    if (!cells || !cells.length) return;
    var c = cells[(this.level * 7 + 3) % cells.length];
    this.lv.cats.push([c[0], c[1], 0, 0, -1, 0, -1, 1]);
    this.pinOn = true;
};
/** Pinata đứng trên ô (x, y): chân đáy ô như gà, thở + thỉnh thoảng nhảy vui (đổi ảnh pinata_happy). Không có _sp (HBAnim bỏ qua). */
HBBoard.prototype._makePinata = function (x, y) {
    var C = this.C, n = new cc.Node(), b = new cc.Node();
    function one(nm) {
        var it = HBArt.info('pinata', nm), bb = it && it.bbox, s = HBArt.spriteW('pinata', nm, C * 0.82 * (bb ? it.w / (bb[2] - bb[0]) : 1));
        if (bb) s.setAnchorPoint(0.5, 1 - bb[3] / it.h);
        b.addChild(s, 0);
        return s;
    }
    var st = one('pinata_stand'), hp = one('pinata_happy');
    hp.setVisible(false);
    n.addChild(b, 0);
    n.setPosition((x + 0.5) * C, -(y + 1) * C + C * 0.08);
    this.layer.addChild(n, 30 + y);
    n._body = b; n._pin = true; n._stand = st; n._happy = hp;
    b.runAction(cc.repeatForever(cc.sequence(cc.delayTime(1.6 + Math.random()), cc.callFunc(function () { st.setVisible(false); hp.setVisible(true); }),
        cc.jumpBy(0.5, cc.p(0, 0), C * 0.2, 1), cc.callFunc(function () { st.setVisible(true); hp.setVisible(false); }),
        cc.scaleTo(0.5, 1.04, 0.96).easing(cc.easeSineInOut()), cc.scaleTo(0.5, 1, 1).easing(cc.easeSineInOut()))));
    return n;
};
/**
 * Sự kiện lõi pinata {p, cat, x, y, lx, ly}: pinata nhảy vào ĐÚNG ngăn đang đè lên nó như gà thường (HBAnim.pinata: chờ miệng
 * ngăn tới, cung hopT <= 0,2 s, chui ổ); đáp xong -> _pinLand.
 */
HBBoard.prototype._onPinata = function (e) {
    HBAnim.pinata(this, e);
};
/**
 * Pinata vừa chui ổ (HBAnim.pinLand: ổ nảy, bụi, "pop" + pinata_collect): lấp lánh + giấy màu ngay, nằm ổ 0,3 s (gốc
 * PinataConsumeEffectDuration 0,6 s tính cả cú nhảy), rồi bật khỏi ổ thành icon pinata bay lên mép trên màn (pinata_fly), nhả ngăn.
 */
HBBoard.prototype._pinLand = function (h, ch) {
    var C = this.C, t = h.t, self = this, seat = HBBoard.nestNode(ch), k = h.k, inner = h.inner;
    function world() { return self.stage.convertToNodeSpace(t.node.convertToWorldSpace(seat.getPosition())); }
    var p0 = world();
    HBFx.burst(this.stage, p0.x, p0.y + C * 0.2, { n: 6, names: ['sparkle', 'star_tiny', 'confetti'], r: C * 0.8, size: C * 0.26, z: 86 });
    seat.runAction(cc.sequence(cc.delayTime(0.3), cc.callFunc(function () {
        var occ = inner ? t.iocc : t.occ;
        if (occ && occ[k] > 0) occ[k]--;                    // nhả ngăn (gà sau vào được)
        var sp = world();
        HBFx.burst(self.stage, sp.x, sp.y, { n: 10, names: ['confetti', 'sparkle'], r: C * 1.3, size: C * 0.3, z: 86 });
        var up = HBArt.spriteW('pinata', 'pinata_icon', C * 0.7), ku = up._sx || 1;
        up.setPosition(sp);
        self.stage.addChild(up, 87);
        up.setScale(ku * 0.6);
        up.runAction(cc.sequence(cc.scaleTo(0.14, ku * 1.3).easing(cc.easeBackOut()),
            cc.spawn(cc.moveTo(0.55, cc.p(540, self.topY + 40)).easing(cc.easeSineIn()), cc.scaleTo(0.55, ku * 0.8), cc.rotateBy(0.55, 20)),
            cc.spawn(cc.scaleTo(0.15, ku * 1.4), cc.fadeOut(0.15)), cc.removeSelf(true)));
        HBSound.play('pinata_fly');
    }), cc.spawn(cc.scaleTo(0.14, 1.25).easing(cc.easeBackOut()), cc.fadeOut(0.14)), cc.removeSelf(true)));
};
/** Thắng: pinata còn trên bàn được gom hết (lõi win.pinata) -> bay lên rồi tan. */
HBBoard.prototype._pinataWin = function () {
    var i, C = this.C;
    for (i = 0; i < this.cats.length; i++) {
        var n = this.cats[i];
        if (!n || !n._pin) continue;
        this.cats[i] = null;
        n.stopAllActions();
        n.runAction(cc.sequence(cc.jumpBy(0.4, cc.p(0, C * 0.6), C * 0.5, 1), cc.spawn(cc.moveBy(0.5, cc.p(0, C * 3)), cc.fadeOut(0.5)), cc.removeSelf(true)));
    }
};
/** Lần đầu có pinata (màn 31): soi pinata + bóng thoại "Move a tray through the Pinata to collect it!" (I2 pinata_guide). */
HBBoard.prototype._pinataTip = function () {
    var P = HBSave.get(), i, tgt = null, C = this.C;
    if (!this.pinOn || P.seen.tip_pinata) return false;
    for (i = 0; i < this.cats.length; i++) if (this.cats[i] && this.cats[i]._pin) { tgt = this.cats[i]; break; }
    if (!tgt) return false;
    P.seen.tip_pinata = 1;
    HBSave.flush();
    HBGuide.spotTip(this, tgt, function () {
        var n = new cc.Node(), it = HBArt.info('pinata', 'pinata_stand'), bb = it && it.bbox;
        var s = HBArt.spriteW('pinata', 'pinata_stand', C * 0.82 * (bb ? it.w / (bb[2] - bb[0]) : 1));
        if (bb) s.setAnchorPoint(0.5, 1 - bb[3] / it.h);
        n.addChild(s, 0);
        s.runAction(cc.repeatForever(cc.sequence(cc.jumpBy(0.5, cc.p(0, 0), C * 0.18, 1), cc.delayTime(0.8))));
        return n;
    }, HBText.PIN.GUIDE);
    return true;
};

// ================================================================================== HBBoard: Stone / lớp phủ khay
HBBoard.prototype._cellsInfo = function (cells) {
    var k, bx = -1, by = -1, sx = 0, sy = 0;
    for (k = 0; k < cells.length; k++) {
        sx += cells[k][0] + 0.5; sy += cells[k][1] + 0.5;
        if (cells[k][1] > by || (cells[k][1] === by && cells[k][0] > bx)) { bx = cells[k][0]; by = cells[k][1]; }
    }
    return { cx: sx / cells.length, cy: sy / cells.length, bx: bx, by: by };
};
/** Đặt sprite (g, n) sao cho tâm hộp alpha ở (x, y) trong node cha, bề ngang alpha w. */
HBBoard.prototype._elemArt = function (par, g, n, w, x, y, z) {
    var it = HBArt.info(g, n), bb = it && it.bbox, s = HBArt.spriteW(g, n, w * (bb ? it.w / (bb[2] - bb[0]) : 1));
    HBArt.atBBox(s, x, y, g, n);
    par.addChild(s, z === undefined ? 4 : z);
    return s;
};
/** Khối đá (Stone 150, beh 1): kit element/stone dựng như thân khay (không khay dưới, không ngăn, không số) + dấu mũi tên 4 hướng. */
HBBoard.prototype._makeStone = function (i) {
    var B = this.B, C = this.C, cells = B.cells[i], n = HBArt.trayOver('stone', cells, C), ci = this._cellsInfo(cells);
    n.cups = [];
    n.setPosition(this._trayPos(i));
    this.layer.addChild(n, 10);
    var mk = this._elemArt(n, 'element', 'stone_arrow_mark', C * 0.56, ci.cx * C, -ci.cy * C, 2);
    mk._mk = 'stone' + i;
    this.trays[i] = { node: n, cups: [], gone: false, cx: ci.cx, cy: ci.cy, bx: ci.bx, by: ci.by, bcol: -2, liners: [], iseats: [],
                      ifill: 0, ipend: 0, idone: false, peeled: false, stone: true };
};
/** Trang trí khay i theo phần tử (gọi cuối _makeTray, cả khi dựng lại sau shrinker): viền sao, băng, xích + ổ khoá. */
HBBoard.prototype._elemTray = function (i) {
    var B = this.B, t = this.trays[i], n = t.node, cells = B.cells[i], C = this.C;
    if (B.star[i]) { var rim = HBArt.trayOver('star_rim', cells, C); n.addChild(rim, 1); t.rim = rim; }
    if (B.frozen(i)) this._iceBuild(i);
    if (B.locked(i)) this._lockBuild(i);
};

// ---- Frozen: băng 3 nấc + bông tuyết + số băng còn
HBBoard.prototype._iceStage = function (left) { return 'ice_' + Math.max(1, Math.min(3, left)); };
HBBoard.prototype._iceBuild = function (i) {
    var B = this.B, t = this.trays[i], C = this.C, left = B.iceInit[i] - B.iprog[i];
    var ov = HBArt.trayOver(this._iceStage(left), B.cells[i], C);
    t.node.addChild(ov, 4);
    var dc = this._elemArt(t.node, 'element', 'decal_snowflake', C * 0.5, t.cx * C, -t.cy * C, 4);
    var lb = HBArt.label(String(left), HBArt.capSize(C * 0.22), { edge: [30, 80, 150], ow: 0.12 });
    lb.setPosition(t.cx * C, -t.cy * C);
    t.node.addChild(lb, 4);
    lb._mk = 'ice' + i;
    t.ice = { over: ov, decal: dc, label: lb, stage: this._iceStage(left) };
    HBFx.breathe(dc, 0.05, 1.6);
};
/** Sự kiện ice {p, left, open}: nứt (đổi nấc + rung + mảnh băng nhỏ) hoặc vỡ hẳn (mảnh băng bắn + lấp lánh, lớp băng tan). */
HBBoard.prototype._onIce = function (e) {
    var t = this.trays[e.p], C = this.C, self = this;
    if (!t || !t.ice) return;
    var I = t.ice, at = cc.p(t.cx * C, -t.cy * C);
    function shards(n, d) {
        for (var k = 0; k < n; k++) {
            var s = self._elemArt(t.node, 'element', 'fx_ice_shards', C * (0.5 + Math.random() * 0.3), at.x, at.y, 11), a = Math.random() * Math.PI * 2;
            s.setRotation(Math.random() * 360);
            s.runAction(cc.sequence(cc.spawn(cc.moveBy(0.45, cc.p(Math.cos(a) * d, Math.sin(a) * d)).easing(cc.easeOut(2)), cc.fadeOut(0.45)), cc.removeSelf(true)));
        }
    }
    HBSound.play(e.open ? 'ice_break' : 'ice_crack');
    if (e.open) {
        t.ice = null;
        shards(3, C * 1.1);
        HBFx.burst(this.layer, t.node.getPositionX() + at.x, t.node.getPositionY() + at.y, { n: 8, names: ['sparkle'], r: C * 1.1, size: C * 0.3, z: 72 });
        var parts = [I.over, I.decal, I.label];
        for (var k = 0; k < parts.length; k++) {
            if (!parts[k]) continue;
            parts[k].runAction(cc.sequence(cc.spawn(cc.scaleTo(0.25, (parts[k]._sx || 1) * 1.08), cc.fadeOut(0.25)), cc.removeSelf(true)));
        }
        return;
    }
    var st = this._iceStage(e.left);
    if (st !== I.stage) {
        var nv = HBArt.trayOver(st, this.B.cells[e.p], C);
        t.node.addChild(nv, 4);
        I.over.removeFromParent(true);
        I.over = nv; I.stage = st;
    }
    I.label.setText(String(e.left));
    HBFx.punch(I.label, 1.4);
    I.decal.runAction(cc.sequence(cc.rotateBy(0.05, 8), cc.rotateBy(0.1, -16), cc.rotateBy(0.05, 8)));
    shards(1, C * 0.6);
};

// ---- Lock: xích lặp qua đoạn ô liền dài nhất + ổ khoá tim ghi số chìa còn thiếu
HBBoard.prototype._lockBuild = function (i) {
    var B = this.B, t = this.trays[i], C = this.C, cells = B.cells[i], k, best = null, key, by = { h: {}, v: {} };
    for (k = 0; k < cells.length; k++) {
        (by.h[cells[k][1]] = by.h[cells[k][1]] || []).push(cells[k][0]);
        (by.v[cells[k][0]] = by.v[cells[k][0]] || []).push(cells[k][1]);
    }
    // đoạn liền dài nhất (ưu tiên ngang; hoà thì đoạn gần tâm khay)
    ['h', 'v'].forEach(function (dir) {
        for (key in by[dir]) {
            if (!by[dir].hasOwnProperty(key)) continue;
            var v = by[dir][key].sort(function (a, b) { return a - b; }), a0 = v[0], j;
            for (j = 1; j <= v.length; j++) {
                if (j < v.length && v[j] === v[j - 1] + 1) continue;
                var len = v[j - 1] - a0 + 1, mid = (a0 + v[j - 1] + 1) / 2, dc = dir === 'h' ? Math.abs(+key + 0.5 - t.cy) : Math.abs(+key + 0.5 - t.cx);
                var sc = len * 10 - dc + (dir === 'h' ? 0.5 : 0);
                if (!best || sc > best.sc) best = { dir: dir, line: +key, a: a0, b: v[j - 1], mid: mid, len: len, sc: sc };
                if (j < v.length) a0 = v[j];
            }
        }
    });
    if (!best) return;
    var horiz = best.dir === 'h', tn = horiz ? 'chain_tile_h' : 'chain_tile_v', it = HBArt.info('element', tn), p = it ? HBArt.path('element', tn) : null;
    var nd = new cc.Node(), thick = C * 0.3, L = best.len * C + C * 0.12;
    nd.setPosition(horiz ? best.mid * C : (best.line + 0.5) * C, horiz ? -(best.line + 0.5) * C : -best.mid * C);
    t.node.addChild(nd, 8);
    if (it && p) {
        // mảnh lặp nối liền, mảnh cuối cắt bớt (setTextureRect) - không giãn mắt xích
        var ks = thick / (horiz ? it.h : it.w), tw = (horiz ? it.w : it.h) * ks, x = -L / 2;
        while (x < L / 2 - 0.5) {
            var seg = Math.min(tw, L / 2 - x), part = seg / ks;
            var s = new cc.Sprite(p, horiz ? HBArt.rectOf('element', tn, 0, 0, part, it.h) : HBArt.rectOf('element', tn, 0, 0, it.w, part));
            s.setScale(ks);
            s.setAnchorPoint(horiz ? 0 : 0.5, horiz ? 0.5 : 1);
            s.setPosition(horiz ? x : 0, horiz ? 0 : -x);
            nd.addChild(s, 0);
            x += seg;
        }
    }
    var pad = this._elemArt(nd, 'element', 'lock_padlock', C * 0.56, 0, -C * 0.04, 2);
    var left = B.keysNeed[i] - B.kgot[i];
    var lb = HBArt.label(String(left), HBArt.capSize(C * 0.17), { color: HBArt.TEAL, plain: true });
    HBArt.onFace(lb, 'element', 'lock_padlock', pad);
    nd.addChild(lb, 3);
    lb._mk = 'lock' + i + '/t';
    pad._mk = 'lock' + i;
    pad.runAction(cc.repeatForever(cc.sequence(cc.delayTime(2.2 + Math.random()), cc.rotateBy(0.08, 8), cc.rotateBy(0.16, -16), cc.rotateBy(0.08, 8))));
    t.lock = { node: nd, pad: pad, label: lb };
};
/** Sự kiện key {p, x, y, left, open}: chìa màu khoá bay từ ô bé vừa nuốt tới ổ (0,36 s); tới nơi trừ số, đủ thì mở khoá. */
HBBoard.prototype._onKey = function (e) {
    var t = this.trays[e.p], C = this.C, self = this;
    if (!t || !t.lock) return;
    var L = t.lock, col = this.B.lockC[e.p], kn = 'key_' + HBArt.kc(col);
    if (!HBArt.has('element', kn)) kn = 'key_yellow';
    var from = cc.p((e.x + 0.5) * C, -(e.y + 0.5) * C), to = L.node.convertToWorldSpace(L.pad.getPosition()), lt = this.layer.convertToNodeSpace(to);
    var k = this._elemArt(this.layer, 'element', kn, C * 0.3, from.x, from.y + C * 0.3, 90), kk = k._sx || 1;
    var mid = cc.p((from.x + lt.x) / 2, Math.max(from.y, lt.y) + C * 1.2);
    this._anim++;
    k.runAction(cc.sequence(cc.scaleTo(0.1, kk * 1.3).easing(cc.easeBackOut()),
        cc.spawn(cc.bezierTo(0.36, [from, mid, lt]).easing(cc.easeSineIn()), cc.rotateBy(0.36, 360), cc.scaleTo(0.36, kk)),
        cc.callFunc(function () {
            self._anim--;
            if (!t.lock) return;
            L.label.setText(String(Math.max(0, e.left)));
            HBFx.punch(L.pad, 1.25);
            HBSound.play('key');
            if (e.open) self._unlock(e.p);
        }), cc.spawn(cc.scaleTo(0.12, kk * 0.4), cc.fadeOut(0.12)), cc.removeSelf(true)));
};
HBBoard.prototype._unlock = function (i) {
    var t = this.trays[i], C = this.C;
    if (!t || !t.lock) return;
    var L = t.lock;
    t.lock = null;
    var rg = this._elemArt(L.node, 'element', 'fx_unlock_ring', C * 0.9, 0, 0, 5), kr = rg._sx || 1;
    rg.setScale(kr * 0.4);
    rg.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.35, kr * 1.4), cc.fadeOut(0.35)), cc.removeSelf(true)));
    L.pad.stopAllActions();
    L.label.runAction(cc.fadeOut(0.15));
    L.pad.runAction(cc.sequence(cc.spawn(cc.jumpBy(0.45, cc.p(C * 0.3, C * 0.2), C * 0.6, 1), cc.rotateBy(0.45, 40), cc.fadeOut(0.45)), cc.removeSelf(true)));
    var ch = L.node.getChildren(), k;
    for (k = 0; k < ch.length; k++) {
        if (ch[k] === L.pad || ch[k] === L.label || ch[k] === rg) continue;
        ch[k].runAction(cc.spawn(cc.moveBy(0.4, cc.p((k % 2 ? 1 : -1) * C * 0.1, -C * 0.5)).easing(cc.easeIn(2)), cc.fadeOut(0.4)));
    }
    L.node.runAction(cc.sequence(cc.delayTime(0.5), cc.removeSelf(true)));
    var w = this.layer.convertToNodeSpace(t.node.convertToWorldSpace(cc.p(t.cx * C, -t.cy * C)));
    HBFx.burst(this.layer, w.x, w.y, { n: 8, names: ['sparkle'], r: C * 1.1, size: C * 0.3, z: 72 });
    HBSound.play('unlock');
    this._dirty = true;
};

// ================================================================================== HBBoard: bé mang chìa / bé sao, Combine, Tower
/** Sau khi dựng bàn: chìa / sao gắn bé, nút buộc Combine. */
HBBoard.prototype._elemBoard = function () {
    var B = this.B, i;
    for (i = 0; i < B.C; i++) {
        var n = this.cats[i];
        if (!n || !n._sp) continue;
        if (B.ckey[i] >= 0) this._catKey(n, B.ckey[i]);
        if (B.cstar[i]) this._catStar(n);
    }
    this._buildClips();
};
HBBoard.prototype._catKey = function (n, col) {
    var kn = 'key_' + HBArt.kc(col), o = HBArt.bboxOff(n._sp);
    if (!HBArt.has('element', kn)) return;
    var s = this._elemArt(n._body, 'element', kn, o.w * 0.3, o.x + o.w * 0.4, o.y - o.h * 0.12, 4);
    s.setRotation(18);
    s.runAction(cc.repeatForever(cc.sequence(cc.rotateTo(0.7, 8).easing(cc.easeSineInOut()), cc.rotateTo(0.7, 24).easing(cc.easeSineInOut()))));
    n._key = s;
};
HBBoard.prototype._catStar = function (n) {
    var o = HBArt.bboxOff(n._sp), s = this._elemArt(n._body, 'element', 'star_badge_on_chick', o.w * 0.38, o.x - o.w * 0.34, o.y - o.h * 0.18, 4);
    HBFx.breathe(s, 0.08, 1.0);
    n._star = s;
};

// ---- Combine: nút buộc giữa 2 khay ghép kề nhau (lớp riêng trên khay, bám theo khay a mỗi khung)
HBBoard.prototype._buildClips = function () {
    var B = this.B, C = this.C, g, a, b, k, j;
    this.clips = [];
    if (!B.groupMembers || !B.groupMembers.length) return;
    if (!this.clipLayer) { this.clipLayer = new cc.Node(); this.layer.addChild(this.clipLayer, 26); }
    for (g = 0; g < B.groupMembers.length; g++) {
        var m = B.groupMembers[g];
        for (a = 0; a < m.length; a++) for (b = a + 1; b < m.length; b++) {
            var A = m[a], Bi = m[b], pairs = [];
            for (k = 0; k < B.cells[A].length; k++) {
                var ax = B.px[A] + B.cells[A][k][0], ay = B.py[A] + B.cells[A][k][1];
                for (j = 0; j < B.cells[Bi].length; j++) {
                    var bx = B.px[Bi] + B.cells[Bi][j][0], by = B.py[Bi] + B.cells[Bi][j][1];
                    if (Math.abs(ax - bx) + Math.abs(ay - by) === 1) pairs.push([ax, ay, bx, by]);
                }
            }
            if (!pairs.length) continue;
            pairs.sort(function (p, q) { return (p[0] + p[1]) - (q[0] + q[1]); });
            var pr = pairs[Math.floor((pairs.length - 1) / 2)], horiz = pr[1] === pr[3];     // cùng hàng: kề ngang -> nút ngang
            var mx = ((pr[0] + pr[2]) / 2 + 0.5) * C, my = -((pr[1] + pr[3]) / 2 + 0.5) * C;
            var nm = horiz ? 'combine_clip_h' : 'combine_clip_v', s = this._elemArt(this.clipLayer, 'element', nm, horiz ? C * 0.78 : C * 0.36, mx, my, 0);
            s._mk = 'clip' + g;
            var tp = this._trayPos(A);
            this.clips.push({ node: s, a: A, b: Bi, g: g, ox: s.getPositionX() - tp.x, oy: s.getPositionY() - tp.y });
        }
    }
};
HBBoard.prototype._syncClips = function () {
    for (var k = 0; k < this.clips.length; k++) {
        var c = this.clips[k], t = this.trays[c.a];
        if (c.gone || !t || !t.node) continue;
        var p = t.node.getPosition();
        c.node.setPosition(p.x + c.ox, p.y + c.oy);
    }
};
/** Sự kiện unbind {ps}: nhóm tách -> dây đứt (fx_rope_snap), nút xoay rơi + mờ. */
HBBoard.prototype._onUnbind = function (e) {
    var C = this.C, k, j;
    for (k = 0; k < this.clips.length; k++) {
        var c = this.clips[k], hit = false;
        if (c.gone) continue;
        for (j = 0; j < e.ps.length; j++) if (e.ps[j] === c.a || e.ps[j] === c.b) hit = true;
        if (!hit) continue;
        c.gone = true;
        var x = c.node.getPositionX(), y = c.node.getPositionY();
        if (HBArt.has('element', 'fx_rope_snap')) {
            var f = this._elemArt(this.clipLayer, 'element', 'fx_rope_snap', C * 0.7, x, y, 2), kf = f._sx || 1;
            f.setScale(kf * 0.5);
            f.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.3, kf * 1.2), cc.fadeOut(0.3)), cc.removeSelf(true)));
        }
        c.node.runAction(cc.sequence(cc.spawn(cc.jumpBy(0.5, cc.p(C * 0.2, -C * 0.6), C * 0.4, 1), cc.rotateBy(0.5, 70), cc.fadeOut(0.5)), cc.removeSelf(true)));
        HBSound.play('rope_snap');
    }
};

// ---- Tower: silo trong bàn (mũi tên 4 phía vẽ sẵn trong ảnh), gà kế tiếp ló cửa silo, huy hiệu số còn lại
HBBoard.prototype._makeTower = function (d) {
    var B = this.B, C = this.C, x = B.dx[d], y = B.dy[d], n = new cc.Node(), it = HBArt.info('element', 'tower_silo'), bb = it && it.bbox;
    // 25/11 (anh: "đơn giản hơn, show gà to hơn"): silo Codex mới silo_simple #1 - thân thùng gỗ, mái vòm trơn, cửa vòm TO.
    // Ảnh nguồn 545 x 535: alpha ngang 15..521 (gồm mũi tên) = 1,2 ô; cửa tối x 160..370 (tâm 265), y 231..403 (bậu 403);
    // thân x 76..457, đáy 469; tâm ảnh (272,5, 267,5)
    var aw = C * 1.2, wImg = aw * (bb ? it.w / (bb[2] - bb[0]) : 1), f = wImg / 545;     // f: px hiển thị / px nguồn
    var open = HBArt.spriteW('element', 'tower_silo', wImg), closed = HBArt.spriteW('element', 'tower_silo', wImg);
    closed.setColor(cc.color(150, 140, 130));
    n.addChild(open, 0);
    n.addChild(closed, 0);
    n.setPosition((x + 0.5) * C, -(y + 0.5) * C);
    this.layer.addChild(n, 60);
    var door = new cc.Node();
    door.setPosition((265 - 272.5) * f, -(403 - 267.5) * f);
    n.addChild(door, 1);
    var bi = HBArt.info('badge', 'badge_count_darkgreen'), bbb = bi && bi.bbox, bw = C * 0.3 * (bbb ? bi.w / (bbb[2] - bbb[0]) : 1);
    var bd = HBArt.spriteW('badge', 'badge_count_darkgreen', bw);
    bd.setPosition((440 - 272.5) * f, -(448 - 267.5) * f);   // góc phải dưới thân (thân tới x 457, đáy 469), ngoài cửa
    bd._mk = 'tower' + d;
    n.addChild(bd, 4);
    var lb = HBArt.label('0', HBArt.capSize(C * 0.3 * 0.44), { edge: [10, 60, 20], mk: 'tower' + d + '/t' });
    HBArt.onFace(lb, 'badge', 'badge_count_darkgreen', bd);
    n.addChild(lb, 5);
    HBFx.breathe(open, 0.025, 1.8);
    // cw: anh 25/11 "gà trong nhà to ra": thân gà rộng ~1,5 cửa (khung gà = cw * 0,5 = 350 px nguồn), ló 70 % thân trên, tì lên bậu
    // (chh = 0: đáy gà ở bậu cửa); to hơn nữa (800) thì gà che gần hết silo. HBBoard.TW / TH: harness nall thử cỡ.
    this.coops[d] = { node: n, open: open, closed: closed, door: door, badge: bd, label: lb, cw: (HBBoard.TW || 700) * f, peekH: HBBoard.TH || 0.7, chh: 0, f: 0, peek: null, tower: true };
    this._syncCoop(d);
};

// ================================================================================== sự kiện lõi đợt 3
/** _drain chuyển sự kiện chưa có ở bàn đợt 1-2 vào đây. */
HBBoard.prototype._elemEvent = function (e) {
    if (e.t === 'key') this._onKey(e);
    else if (e.t === 'ice') this._onIce(e);
    else if (e.t === 'pinata') this._onPinata(e);
    else if (e.t === 'unbind') this._onUnbind(e);
};
