// FILE: src/jsGames/HopBox/HBPopups.js
/**
 * Popup đợt 1 của Chick Carton (thứ tự gốc ở HBFlow). Mọi popup dựng bằng HBUi.Pop (chạm đi qua HBUi.route của màn đang mở).
 * Đợt 2 (HBPopMeta): winShow chuyển các bước rank / piggy / rescue / event / derbyEnd / spin / ach sang HBPopMeta; rương từ màn
 * tới >= 15 có nút QC x2 (chest_video_start); trang thắng thêm nút "Try It Early" (cửa sổ màn thử) + nhãn Extra Bonus trên nút
 * CLAIM x3 (game_end_rv_reward: QC thì nhận thêm thưởng bậc thời gian) - KHÔNG dời khối nào của bố cục đo theo mockup m_win.
 *   boosterUnlocked (Item Unlocked + tay chỉ ô), elementIntro (Well Done - Coop), winShow (bảng hàm cho từng bước sau thắng:
 *   streak, inter (+ màn báo trước QC), complete (trang LEVEL COMPLETE), ach, chest, gift, ready, slide), settings,
 *   takeBreak (thoát màn), helpMe (kẹt), buyBooster, login7 (Farm Calendar), dailyGift (Morning Basket).
 * Bố cục trang LEVEL COMPLETE theo mockup kit/gen/ref/a1_win_1080.png (toạ độ trong box: tâm khung, y lên).
 */
var HBPopups = (function () {
    // m_win (kit/mock916, 941 x 1672 -> 1080 x 1920) đo bằng tools/hopbox_ui/measure_mock.py (mock_layout.json "win"),
    // đổi ra cỡ ảnh art hiển thị (gồm lề trong suốt); toạ độ trong box: x - 540, y = 960 - y1080 (box co = 1 ở máy 1920)
    var WIN = { span: 1890, panel: [1007, 1451, 1.5, -125.5],
                cups: [[95, 282], [158, 282], [221, 282], [284, 282], [347, 282], [95, 330], [158, 330], [221, 330], [284, 330],
                       [347, 330], 80],
                // tia vàng [rộng, y, rộng quầng, độ đậm]; lấp lánh [x, y, rộng]; giấy màu / lông [nhóm, tên, x, y, rộng, góc]
                // (vị trí theo mockup m_win, toạ độ box)
                rays: [1500, 400, 1000, 215],
                sparkle: [[-340, 890, 70], [260, 890, 60], [-320, 490, 56], [370, 510, 64], [-300, -70, 60], [400, -40, 50],
                          [-380, 210, 44], [330, 250, 48]],
                float: [['fx', 'confetti_pink', -430, 820, 46, 20], ['fx', 'confetti_yellow', 430, 700, 40, -30],
                        ['fx', 'confetti_green', -390, -140, 40, 15], ['fx', 'confetti_pink', 340, -130, 44, -20],
                        ['fx', 'confetti_blue', 410, -190, 36, 40], ['fx', 'confetti_yellow', -130, -860, 44, 10],
                        ['fx', 'confetti_pink', 170, -860, 40, -25], ['fx', 'confetti_red', 330, -880, 38, 30],
                        ['fx', 'feather_white', 320, 850, 120, -25], ['fx', 'feather_white', -410, 230, 100, 30],
                        ['fx', 'feather_white', 370, 300, 90, -40], ['fx', 'feather_white', -420, -810, 110, 20]],
                // gà mẹ: v8 23/11 đo ĐIỂM ẢNH (tools/hopbox_ui/pix_blocks.py): hợp 2 mắt mockup 212 x 59 tâm 537, 613.5 -> khung anim
                // vẽ đầu to hơn khung cũ 1,4 % -> rộng 687,7 -> 678,1, tâm dời theo mắt
                rib: [898.2, -0.5, 620], title: [615.5], hen: [678.1, -2.5, 220.8],
                // hộp ALPHA mockup [rộng, cao, tỉ lệ góc kit, x, y]: viên thưởng (đo mép trực tiếp, không khớp mẫu được: viền kit
                // dày hơn mockup), rãnh thanh rương, nút; chữ [x, y, cao chữ hoa / số] (số xu = Baloo teal, không viền)
                pill: [461, 145.5, 1.0, 1, -149.25], coin: [136.1, -98.5, -140.5], pillText: [73.5, -141.5, 74],
                // thanh rương v8 (23/11, đo điểm ảnh): mockup RÃNH TỐI 158..716 x 1227..1303 (viền kem mỏng), ruột xanh 160.. x
                // 1229..1301 (cao 72, tâm 1265 = tâm chữ "4/10"). Kit progress_track viền cam DÀY (rãnh hàng 37,5..106 / cột 32..584
                // trong ảnh 616 x 146, hộp alpha 10..135) -> khớp RÃNH (không khớp viền ngoài): tỉ lệ 76 / 68,5 = 1,1095, hộp alpha
                // 133,6..759,3 x 1196,5..1335,2 (rãnh tối chạy tới mép rương 728 như mockup, đầu tròn khuất sau rương). Ruột kit event_fill (phần xanh hàng 22..99 /
                // cột 22..759 trong ảnh 783 x 122, alpha 8..114 / 8..775): xanh cao 72 -> cao alpha 99,1; fill [cao alpha, tâm y,
                // mép trái alpha, rộng alpha khi đầy 10/10] (mép trái xanh 160, phải 714)
                bar: [625.7, 138.7, 1.1095, -93.55, -305.85], fill: [99.1, -305, -393.1, 582.1], barText: [-51, -304.5, 47],
                chest: [219.5, 290.5, -291.5],
                // quầng rương (mockup: lóe vàng sau nắp rương, điểm R >= 245 G >= 195 B <= 110 trong hộp 695..960 x 1075..1352):
                // kit popup/sunburst (tia xoay) + popup/glow_disc (quầng tròn sau thân rương) [rộng tia, x, y, độ đậm, rộng quầng, x, y]
                chestGlow: [380, 280, -252, 255, 320, 282.5, -291.5],
                // CLAIM x3: máy quay trắng (kit popup/icon_video_white: máy quay KEM + tam giác cam, chờ bản trắng đặc viền xanh -
                // CAN_THEM Y) - mockup khối trắng 253..379 x 1419..1498 (rộng 126; phần sáng kit = 0,968 rộng alpha -> alpha 130),
                // khe 35 tới chữ, chữ hoa 73 (font Baloo rộng hơn chữ mockup 41 px -> cụm 0,94 mặt nút); cụm giữa MẶT nút
                claimIcon: [130, 35, 73, 0.94],
                claim: [763, 197, 1.228, 0.5, -502.5], cont: [522, 145, 1.088, -1, -687.5] };

    function rewardRow(pop, r, y, size) {
        // hàng thưởng: [icon, số] cho xu + từng booster, canh giữa
        var items = [], k;
        if (r.coin) items.push(['ui', 'coin', 'x' + r.coin]);
        for (k = 0; k < HBMeta.BOOSTERS.length; k++) if (r[HBMeta.BOOSTERS[k]]) items.push(['ui', 'ic_' + HBMeta.BOOSTERS[k], 'x' + r[HBMeta.BOOSTERS[k]]]);
        var w = size || 150, gap = 70, total = items.length * w + (items.length - 1) * gap, x = -total / 2 + w / 2, out = [];
        for (k = 0; k < items.length; k++) {
            var ic = pop.art(items[k][0], items[k][1], w, x, y + 20, 6);
            var lb = pop.text(items[k][2], w * 0.38, x, y - w * 0.52, {});
            out.push(ic, lb);
            x += w + gap;
        }
        return out;
    }

    /**
     * Biểu tượng phần tử k rộng w (Coop = chuồng ló gà, rộng x1,1): kit element/ (tên logic 'ui/el_*' chỉ có arrow / elevator).
     * Phần tử chưa có hình kit -> null (không vẽ thay).
     */
    /** [nhóm, tên] ảnh elIcon(k) (để căn theo hộp alpha: HBArt.atBBox). */
    function elName(k) {
        if (k === 'elevator') return ['dispenser', 'coop_peek'];
        if (k === 'arrow') return ['ui', 'el_arrow'];
        if (k === 'layer' && HBArt.has('element', 'icon_elem_layer_tray')) return ['element', 'icon_elem_layer_tray'];
        if (HBArt.has('element', 'icon_elem_' + k)) return ['element', 'icon_elem_' + k];
        return ['ui', 'el_' + k];
    }
    function elIcon(k, w) {
        if (k === 'elevator') return HBArt.spriteW('dispenser', 'coop_peek', w * 1.13);
        if (k === 'arrow') return HBArt.ui('el_arrow', w);
        // Double Tray: icon KHÔNG khung tròn nướng sẵn (anh 24/11: khung tròn + khung vuông popup chồng nhau rối), cặp Arrow Tray
        if (k === 'layer' && HBArt.has('element', 'icon_elem_layer_tray')) return HBArt.spriteW('element', 'icon_elem_layer_tray', w);
        if (HBArt.has('element', 'icon_elem_' + k)) return HBArt.spriteW('element', 'icon_elem_' + k, w);    // đợt 3: combine..stone
        return HBArt.has('ui', 'el_' + k) ? HBArt.ui('el_' + k, w) : null;
    }
    /**
     * Nút bằng ảnh kit (g, n) rộng w (nút có icon nướng sẵn bên trái: o.tx = dời tâm chữ sang phải, phần bề ngang ảnh) - KHÔNG
     * gắn cặp _mk chữ / nền (mặt ảnh gồm cả icon nướng sẵn, như viên streak sảnh). Trả b như HBUi.Pop.button.
     */
    function artBtn(p, g, n, w, x, y, str, cb, o) {
        o = o || {};
        var holder = new cc.Node(), sp = HBArt.spriteW(g, n, w), it = HBArt.info(g, n), h = it ? it.h * w / it.w : w * 0.4;
        holder.setPosition(x, y);
        holder._sx = holder._sy = 1;
        if (o.mk) sp._mk = o.mk;                    // nhãn soát (harness / do_lech): chỉ khối nút, chữ lệch có chủ ý (o.tx) không đo
        holder.addChild(sp, 0);
        if (str) {
            var f = HBArt.faceOff(g, n, sp), tx = (o.tx || 0) * w;
            var lb = HBArt.label(str, HBArt.capSize(h * (o.cap || 0.27)), { edge: o.edge || HBArt.GREEN_D, w: (f.w - 2 * Math.abs(tx)) * 0.9 });
            lb.setPosition(f.x + tx, f.y);
            holder.addChild(lb, 2);
            holder.label = lb;
        }
        p.box.addChild(holder, o.z || 7);
        var b = { node: holder, x: x, y: y, w: w, h: h, cb: cb, on: true, sound: 'button' };
        p.buttons.push(b);
        return b;
    }

    // ================================================================ vào màn
    /**
     * "Item Unlocked" (màn 8 Magnet / 12 Claw / 16 Shrinker, gốc ảnh 10 / 22 / 38), luật popup phải wow: khung bung, tia nắng
     * xoay + quầng sáng thở sau icon, icon RƠI xuống nảy + bung sao lấp lánh, sao nhấp nháy quanh icon, chữ hiện lần lượt, nút
     * CLAIM thở. CLAIM / X / back: icon BAY theo đường cong từ popup về ĐÚNG ô của nó trên kệ (nhỏ dần, xoay nhẹ, vệt sao),
     * chạm ô thì loé sáng + vòng sáng + ô nảy + số đếm 0 -> n; rồi ô mời bấm / hướng dẫn lần đầu (HBGuide.boosterSlot) và next().
     * Ô đích để trống tới lúc đáp (board._boHide, HBBoard._beforeLevel).
     */
    /**
     * Bố cục Item Unlocked / Well Done (chung khung): cân như tờ demo popup_dot4 #2 / #3 (soát phạm vi B 23/11, đo luật màu
     * mock_cmp/b_measure.py): lòng kem 747 x 885 tâm y 1017,5 (y xuống; lòng kem = cao khung - 117; bản cũ 771 x 800 tâm 970), ruy băng xanh 764 rộng tâm y 529 (thân xanh ảnh kit = 0,976 rộng ảnh, tâm +4,5 px),
     * khối chữ giữa dải 1123..1241, nút (thân xanh) tâm y 1371 rộng 437. Nút: họ nút m_win (CONTINUE 145 px hộp alpha, góc theo nút xanh CLAIM m_win
     * 1,228 x 145 / 197; nút CLAIM x3 197 px của m_win là nút QC cỡ đại, không dùng cho popup gọn). pop [w, h, dy], rib [rộng,
     * dy ruy băng], icon y + iconW (2 càng kẹp demo 291 x 142 tâm y 915), text [y dòng 1, 2, 3], btn [[alpha w, h, góc], y].
     */
    var UNL_L = { pop: [836, 1002, -55.5], rib: [783, -10], icon: 167.5, iconW: 310, text: [-95.5, -160.5, -203.5], btn: [[472, 145, 0.904], -358] };
    /**
     * UNL_L theo số dòng câu mô tả (anh 24/11 ảnh Claw: "bên trên thừa nhiều, bên dưới bị đè text"): mô tả > 1 dòng thì khối chữ
     * lên đúng (dòng thêm x cao dòng Fredoka 1,38) để đáy mô tả cách nút như bản 1 dòng; icon lên 60 % phần đó (chỗ thừa trên).
     */
    function unlFit(desc, size) {
        var n = HBArt.label(desc, size, { plain: true, wrap: 640 }), ln = n.lineCount ? n.lineCount() : 1;
        var ex = Math.max(0, ln - 1) * size * 1.38, U = {}, q;
        for (q in UNL_L) if (UNL_L.hasOwnProperty(q)) U[q] = UNL_L[q];
        U.icon = UNL_L.icon + ex * 0.6;
        U.text = [UNL_L.text[0] + ex, UNL_L.text[1] + ex, UNL_L.text[2] + ex];
        return U;
    }
    function boosterUnlocked(board, k, next) {
        var U = unlFit(HBText.BO[k][1], 42), p = new HBUi.Pop(board, U.pop[0], U.pop[1], { closable: false, dy: U.pop[2] });
        p.title(HBText.ITEM_UNLOCKED, { size: 68, img: 'title_item_unlocked', w: U.rib[0], dy: U.rib[1] });
        if (HBArt.has('fx', 'rays')) { var r = p.art('fx', 'rays', 640, 0, U.icon, 1); r.runAction(cc.repeatForever(cc.rotateBy(6, 360))); }
        if (HBArt.has('fx', 'glow')) { var gl = HBAnim.halo(p.box, 0, U.icon, 520, 2); gl._noStagger = true; }
        var ic = p.art('ui', 'ic_' + k, U.iconW, 0, U.icon, 5), ik = ic._sx || 1;
        ic._noStagger = true;
        ic._mk = 'pop.bo_icon';
        // icon rơi từ trên xuống, nảy, bung sao (sau khi khung bung xong), rồi thở
        ic.setPosition(0, U.icon + 260);
        ic.setScale(ik * 0.4);
        ic.setOpacity(0);
        ic.runAction(cc.sequence(cc.delayTime(0.22), HBFx.waitShow(ic),
            cc.spawn(cc.fadeIn(0.12), cc.moveTo(0.32, cc.p(0, U.icon)).easing(cc.easeBackOut()), cc.scaleTo(0.32, ik * 1.18)),
            cc.callFunc(function () {
                HBFx.burst(p.box, 0, U.icon, { n: 12, names: ['sparkle', 'star_tiny'], r: 260, size: 64, z: 6 });
                HBSound.play('unlock');
            }),
            cc.scaleTo(0.16, ik * 0.94, ik * 1.06), cc.scaleTo(0.14, ik).easing(cc.easeBackOut()),
            cc.callFunc(function () { HBFx.breathe(ic, 0.05, 1.3); })));
        var tw = HBAnim.sparkles(p.box, [[-185, 265, 46], [190, 245, 38], [-215, 70, 32], [205, 60, 42], [0, 330, 30]], 6);
        for (var t = 0; t < tw.length; t++) tw[t]._noStagger = true;
        p.text(HBText.YOU_UNLOCKED, 46, 0, U.text[0], { plain: true, wrap: 640 });
        p.text(HBText.BO[k][0], 58, 0, U.text[1], { color: [232, 92, 40], edge: [110, 40, 10] });
        p.text(HBText.BO[k][1], 42, 0, U.text[2], { plain: true, wrap: 640, ay: 1 });
        var claimed = false;
        function claim() {
            if (claimed) return;
            claimed = true;
            var from = p.toStage(0, U.icon), w0 = U.iconW * p.fit * (ic.getScaleX() / ik);
            p.closeFx(function () { flyToSlot(board, k, from, w0, next); });
        }
        var cb = p.button('green', U.btn[0][0], 0, U.btn[1], HBText.CLAIM, claim, { size: 64, fit: U.btn[0] });
        p.closeBtn(claim);                       // nút X đỏ góc như gốc (ảnh 10, 22, 38) - đóng = nhận
        p.onBack = claim;
        p.open();
        if (cb && cb.node) cb.node.runAction(cc.sequence(cc.delayTime(0.9), cc.callFunc(function () { HBFx.breathe(cb.node, 0.04, 1.1); })));
        if (board._log) board._log.push('bo_pop:' + k);
    }
    /**
     * Icon booster k bay từ `from` (stage, cỡ w0 px) theo đường cong về tâm icon trong ô của nó (board._slotIcon): nhỏ dần về cỡ
     * icon ô, xoay nhẹ, vệt sao. Đáp: ô hiện icon (bỏ board._boHide[k]) + loé sáng + vòng sáng + sao + ô nảy + số đếm lên; 0,35 s
     * sau -> HBGuide.boosterSlot (ô mời bấm / hướng dẫn lần đầu) rồi done(). board._boFly = {k, x, y, w, landed} (harness soát).
     */
    function flyToSlot(board, k, from, w0, done) {
        var d = board._slotIcon ? board._slotIcon(k) : null;
        function land() {
            if (board._boHide) delete board._boHide[k];
            board._syncSlots();
            if (d) {
                var s = d.s, P = HBSave.get(), n = P.boost[k] | 0, j;
                HBFx.punch(s.node, 1.25);
                HBFx.ring(board.stage, d.x, d.y, s.w * 1.7, 118);
                HBFx.burst(board.stage, d.x, d.y, { n: 12, names: ['sparkle', 'star_tiny'], r: s.w * 0.85, size: s.w * 0.22, z: 119 });
                if (HBArt.has('fx', 'glow_dot')) {
                    var fl = HBArt.spriteW('fx', 'glow_dot', s.w * 0.7), fk = fl._sx || 1;
                    fl.setPosition(d.x, d.y);
                    board.stage.addChild(fl, 117);
                    fl.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.3, fk * 3.2).easing(cc.easeOut(2)), cc.fadeOut(0.3)), cc.removeSelf(true)));
                }
                for (j = 0; j < s.kids.length; j++) {
                    if (s.kids[j]._mk === 'game.badge' + d.i + '/t') { HBFx.countUp(s.kids[j], 0, n, 0.4, String, 0.05); break; }
                }
            }
            HBSound.play('unlock');
            if (board._boFly) board._boFly.landed = true;
            board.runAction(cc.sequence(cc.delayTime(0.35), cc.callFunc(function () { HBGuide.boosterSlot(board, k); if (done) done(); })));
        }
        if (!d) { land(); return; }
        var ic = HBArt.ui('ic_' + k, w0), k0 = ic._sx || 1, k1 = k0 * d.w / Math.max(1, w0), T = 0.62, side = d.x >= from.x ? 1 : -1;
        ic.setPosition(from.x, from.y);
        ic._mk = 'fly.bo_icon';
        board.stage.addChild(ic, 120);
        board._boFly = { k: k, x: d.x, y: d.y, w: d.w, landed: false };
        // đường cong: vọt lên + lệch ngang ra ngoài rồi sà xuống ô
        var c1 = cc.p(from.x - side * 160, from.y + 220), c2 = cc.p(d.x + side * 60, d.y + 520);
        var trail = [], i;
        for (i = 0; i < 6; i++) {
            trail.push(cc.delayTime(T / 7), cc.callFunc(function () {
                var sp = HBFx.particle(board.stage, 'sparkle', ic.getPositionX(), ic.getPositionY(), 119, 34 + Math.random() * 20);
                if (sp) sp.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.35, (sp._sx || 1) * 0.2), cc.fadeOut(0.35)), cc.removeSelf(true)));
            }));
        }
        ic.runAction(cc.sequence(cc.scaleTo(0.12, k0 * 1.12).easing(cc.easeBackOut()),
            cc.spawn(cc.bezierTo(T, [c1, c2, cc.p(d.x, d.y)]).easing(cc.easeSineInOut()), cc.scaleTo(T, k1).easing(cc.easeSineIn()),
                     cc.sequence(cc.rotateTo(T * 0.5, -side * 14), cc.rotateTo(T * 0.5, 0)), cc.sequence(trail)),
            cc.callFunc(land), cc.removeSelf(true)));
    }

    function elementIntro(board, k, next) {
        var U = unlFit(HBText.EL[k] ? HBText.EL[k][1] : '', 40), p = new HBUi.Pop(board, U.pop[0], U.pop[1], { closable: false, dy: U.pop[2] });
        p.title(HBText.WELL_DONE, { size: 70, img: 'title_well_done', w: U.rib[0], dy: U.rib[1] });
        if (HBArt.has('fx', 'rays')) { var r = p.art('fx', 'rays', 640, 0, U.icon, 1); r.runAction(cc.repeatForever(cc.rotateBy(6, 360))); }
        // ánh sáng như popup booster (anh 23/11): quầng thở sau phần tử + sao lấp lánh quanh
        if (HBArt.has('fx', 'glow')) { var gl = HBAnim.halo(p.box, 0, U.icon, 520, 2); gl._noStagger = true; }
        var tw = HBAnim.sparkles(p.box, [[-185, U.icon + 115, 46], [190, U.icon + 95, 38], [-215, U.icon - 80, 32], [205, U.icon - 90, 42],
                                         [0, U.icon + 180, 30]], 6);
        for (var t = 0; t < tw.length; t++) tw[t]._noStagger = true;
        var co = elIcon(k, 300);
        if (co) { p.add(co, 0, U.icon, 5); HBFx.bob(co, 8, 1.6, 0.4); }
        p.text(HBText.YOU_UNLOCKED, 46, 0, U.text[0] + 21, { plain: true, wrap: 640 });
        p.text(HBText.EL[k] ? HBText.EL[k][0] : k, 60, 0, U.text[1] + 21, { color: [232, 92, 40], edge: [110, 40, 10] });
        // mô tả: khung kem trong ~700 px (popup 836 - viền) -> bẻ 640 + cân dòng (HBArt wrapStr), anh 24/11 chữ tràn khung
        p.text(HBText.EL[k] ? HBText.EL[k][1] : '', 40, 0, U.text[2] + 21, { plain: true, wrap: 640, ay: 1 });
        var shut = function () { if (p._closing || p.closed) return; p.closeFx(next); };
        p.button('green', U.btn[0][0], 0, U.btn[1], HBText.CONTINUE, shut, { size: 62, fit: U.btn[0] });
        p.closeBtn(shut);                        // nút X đỏ góc như gốc (ảnh 08, 34)
        p.onBack = shut;
        p.open();
    }

    // ================================================================ sau thắng
    /** Bảng hàm hiển thị cho HBFlow.run (mỗi hàm (step, next)). */
    function winShow(board, res) {
        var page = null;
        var S = {
            slide: function (s, next) {
                board.runAction(cc.sequence(cc.delayTime(0.15), cc.callFunc(function () { board.scene.startLevel(res.level + 1, { slide: true }); })));
            },
            streak: function (s, next) { streak(board, s, next); },
            rank: function (s, next) { HBPopMeta.derbyBoard(board, s, next); },
            piggy: function (s, next) { HBPopMeta.piggy(board, s, next); },
            rescue: function (s, next) { HBPopMeta.streakRescue(board, s, next, true); },
            event: function (s, next) { HBPopMeta.collect(board, s, next); },
            derbyEnd: function (s, next) { HBPopMeta.derbyEnd(board, next); },
            spin: function (s, next) { HBPopMeta.luckySpin(board, s, next); },
            inter: function (s, next) {
                if (!HBAds.interDue(res.level)) { next(); return; }
                if (HBAds.noticeDue()) adNotice(board, function () { HBAds.noticeShown(); HBAds.showInter(next); });
                else HBAds.showInter(next);
            },
            complete: function (s, next) { page = levelComplete(board, s, next); },
            pinata: function (s, next) { HBElem.party(board, s, next); },             // đợt 3: Pinata Party (màn 31+)
            ach: function (s, next) { if (typeof HBPopMeta !== 'undefined') HBPopMeta.achievement(board, s, next); else achievement(board, s, next); },
            chest: function (s, next) { if (page) page.openChest(s.reward, next, s.video); else next(); },
            gift: function (s, next) { HBSave.get().gift.auto = HBMeta.dayKey(); HBSave.flush(); dailyGift(board, next); },
            ready: function (s, next) { if (page) page.ready(s.level, s); next(); }
        };
        return S;
    }

    /**
     * Trang LEVEL COMPLETE (mockup kit/mock916/m_win.png, số đo đổi sang 1080 x 1920, toạ độ trong box: tâm màn, y lên):
     * nền trang trại + quầng nắng, khung kem viền gỗ, ruy băng xanh + chữ tiêu đề kit, gà mẹ ôm khay, viên xu "x10",
     * thanh rương n/10 + rương, nút xanh "CLAIM x3" (QC thưởng nhân 3 xu) + nút kem "CONTINUE".
     */
    function levelComplete(board, s, next) {
        var HH = board.HH, W = WIN;
        var p = new HBUi.Pop(board, 0, 0, { closable: false, panel: false, dim: 255, dimColor: [120, 170, 90] });
        // bố cục mockup (W.span); nút dựng ở bước 'ready' (SAU open): đáy CONTINUE -760 (Try It Early = popup riêng) -> Pop.open /
        // clearBanner dời + co trang để đáy nút thấp nhất trên dải banner (TEST_MAY_V4 #2)
        p.fitTo(W.span, 30);
        p._lo = -768;
        var it = HBArt.info('bg', 'bg_lobby');
        if (it) {
            var bg = HBArt.sprite('bg', 'bg_lobby'), k = Math.max(1080 / it.w, HH / it.h);
            bg.setScale(k); bg.setPosition(540, HH / 2);
            p.layer.addChild(bg, 0);
        }
        var card = HBArt.nine('ui', 'panel', W.panel[0], W.panel[1], 110);
        p.add(card, W.panel[2], W.panel[3], 0);
        p.card = card;
        // "wow" như mockup m_win: quầng nắng + tia vàng xoay chậm sau gà mẹ, lấp lánh quanh gà, giấy màu + lông lơ lửng quanh khung
        var fxl = new cc.Node();
        fxl._noStagger = true;
        p.add(fxl, 0, 0, 1);
        HBAnim.halo(fxl, 0, W.rays[1], W.rays[2], 0);
        if (HBArt.has('fx', 'rays')) {
            var rays = HBArt.spriteW('fx', 'rays', W.rays[0]);
            rays.setPosition(0, W.rays[1]);
            rays.setOpacity(W.rays[3]);
            fxl.addChild(rays, 1);
            rays.runAction(cc.repeatForever(cc.rotateBy(18, 360)));
        }
        var deco = new cc.Node();
        deco._noStagger = true;
        p.add(deco, 0, 0, 9);
        HBAnim.sparkles(deco, W.sparkle, 0);
        // TEST_MAY_V6 ⚪8: hàng 2-3 viên thưởng rộng hơn 1 viên -> giấy màu tĩnh (xanh lá -390,-140 / hồng 340,-130 / xanh dương
        // 410,-190) rơi đúng lên icon xu / vịt -> bỏ món giấy nào chạm hàng viên
        var gI0 = board.got ? board.got.items | 0 : 0, gD0 = board.got ? board.got.ducks | 0 : 0;
        var nP0 = 1 + (gI0 > 0 ? 1 : 0) + (gD0 > 0 && HBArt.animMeta('duck') ? 1 : 0), fl = W.float, fi;
        if (nP0 > 1) {
            var pw0 = nP0 === 2 ? 400 : 300, rx = ((nP0 - 1) * (pw0 + 26) + pw0) / 2, ry = W.pill[1] / 2;
            fl = [];
            for (fi = 0; fi < W.float.length; fi++) {
                var f0 = W.float[fi], fr = f0[4] / 2;
                if (Math.abs(f0[2] - W.pill[3]) < rx + fr && Math.abs(f0[3] - W.pill[4]) < ry + fr) continue;
                fl.push(f0);
            }
        }
        HBAnim.floaters(deco, fl, 0);
        // ruy băng + tiêu đề: "LEVEL COMPLETE!" CONG Codex vẽ theo mặt ruy băng (ttext/level_complete, luật tiêu đề trên nền cong
        // 23/11); chưa đóng gói bộ chữ thì ảnh chữ rời giữa MẶT như cũ
        var rib = p.art('ui', 'ribbon', W.rib[0], W.rib[1], W.rib[2], 5), ttl = HBArt.ribbonText('level_complete', rib, 'ui', 'ribbon');
        rib._mk = 'win.ribbon';
        if (ttl) p.box.addChild(ttl, 6);
        else if (ttl === null) {
            var rf = HBArt.faceOff('ui', 'ribbon', rib), tn = HBArt.has('ui', 'title_level_complete_2line') ? 'title_level_complete_2line' :
                     (HBArt.has('ui', 'title_level_complete') ? 'title_level_complete' : null);
            if (tn) {
                ttl = HBArt.ui(tn, W.title[0]);
                var tf = HBArt.faceOff('ui', tn, ttl);
                p.add(ttl, rib.getPositionX() + rf.x - tf.x, rib.getPositionY() + rf.y - tf.y, 6);
            } else ttl = p.text(HBText.LEVEL_COMPLETE, 74, rib.getPositionX() + rf.x, rib.getPositionY() + rf.y, { edge: HBArt.GREEN_D, w: rf.w * 0.9 });
        }
        if (ttl) ttl._mk = 'win.ribbon/t';
        p.rib = rib;
        var hen = p.hen('hug_tray', W.hen[0], W.hen[1], W.hen[2], 5);
        HBAnim.popIn(hen, 0.15);                       // bung 0,6 -> 1,05 -> 1 rồi mừng (nhảy 2 nhịp) -> thở
        HBAnim.henCheer(hen, 0.55);
        // khay trứng gà mẹ ôm: 10 gà (đủ 10 màu) lần lượt rơi vào NẰM TRONG ổ thò đầu ra (v8, HBBoard.nestPose) - như mockup m_win.
        // Miệng 10 ổ bầu dục ĐO trên khung hen/hug_tray (px khung, y xuống; vành sáng quanh lòng ổ, hàng trên dẹt hơn vì nghiêng):
        // [tâm x, tâm y, rộng, cao]. Khuôn = đĩa tròn badge2/badge_green co theo bầu dục + phần trên rộng bằng bước ổ - 2 (đầu nhô
        // không bị cắt, không lấn ổ kề). Gà rộng 70 px khung (~1,1 bước ổ như mockup), lộ 74 % cao gà (đầu nhô qua mép trên ổ dẹt).
        // Gà là con sprite gà mẹ (theo nhịp bung / mừng / thở của gà mẹ).
        var EGG = [[126.5, 280, 57, 42], [189.5, 280, 57, 42], [253.5, 280, 57, 42], [318, 280, 57, 42], [382.5, 280, 57, 42],
                   [124, 331, 57, 48], [188.5, 331, 57, 48], [254, 331, 57, 48], [320.5, 331, 57, 48], [384, 331, 57, 48]];
        // màu theo mockup m_win: hàng trên vàng cam đỏ hồng tím, hàng dưới xanh dương xanh ngọc xanh lá nâu trắng (chỉ số màu HBArt.KC)
        var EGG_C = [2, 4, 1, 6, 3, 8, 5, 7, 9, 0];
        var hi = HBArt.info('hen', 'hug_tray'), di = HBArt.info('badge2', 'badge_green'), ci;
        if (hi && di && di.bbox && hen._sx) {
            var db = di.bbox, dcx = (db[0] + db[2]) / 2, dcy = (db[1] + db[3]) / 2;
            for (ci = 0; ci < 10; ci++) {
                var eg = EGG[ci], seat = HBArt.chickA(EGG_C[ci], 'stand', 1);
                seat._kc = HBArt.ckc(EGG_C[ci]);
                hen.addChild(seat, ci < 5 ? 1 : 2);
                HBBoard.nestPose(seat, { x: eg[0], y: hi.h - eg[1], w: eg[2], h: eg[3], g: 'badge2', n: 'badge_green',
                    sc: [eg[2] / (db[2] - db[0]), eg[3] / (db[3] - db[1])], sx: eg[0] + (di.w / 2 - dcx) * eg[2] / (db[2] - db[0]),
                    sy: hi.h - eg[1] - (di.h / 2 - dcy) * eg[3] / (db[3] - db[1]), capW: 62, core: [dcx - 30, dcy - 30, dcx + 30, dcy + 30],
                    nw: 70 / 57, nlo: 0.74, z: ci < 5 ? 1 : 2, delay: 0.45 + ci * 0.07, sink: 0.9 });
            }
            // tay gà mẹ ôm 2 mép khay TRÊN gà ổ đầu / cuối hàng (anh 24/11 "chim trắng đè lên tay gà mẹ"): lớp tay CẮT từ chính
            // khung hug_tray (kit popup/hug_tray_hands, cùng cỡ khung, chỉ lông tay 2 bên mép khay)
            if (HBArt.has('popup', 'hug_tray_hands')) {
                var hd = HBArt.sprite('popup', 'hug_tray_hands');
                hd.setPosition(hi.w / 2, hi.h / 2);
                hen.addChild(hd, 3);
            }
        }
        // viên thưởng xu (+ vật sự kiện / vịt Derby nhặt trong màn: thêm viên cùng kiểu bên phải, cả hàng co lại giữa khung - gốc
        // ảnh 53 / 66 "x10 + bánh x2 + cú x4"; không nhặt gì thì đúng 1 viên như mockup m_win)
        var gI = board.got ? board.got.items | 0 : 0, gD = board.got ? board.got.ducks | 0 : 0, ext = [];
        if (gI > 0) ext.push(['item', gI]);
        if (gD > 0 && HBArt.animMeta('duck')) ext.push(['duck', gD]);
        var nP = 1 + ext.length, pw = nP === 1 ? W.pill[0] : (nP === 2 ? 400 : 300), pk = pw / W.pill[0], tk = nP === 1 ? 1 : Math.sqrt(pk);
        var pg = 26, px0 = nP === 1 ? W.pill[3] : W.pill[3] - (nP - 1) * (pw + pg) / 2;
        var nMk = 0;
        function pillAt(x) {
            var pl = HBArt.nineBox('ui', 'pill_reward', pw, W.pill[1], W.pill[2], 70);
            p.add(pl, x - pl._ao.x, W.pill[4] - pl._ao.y, 5);
            if (nP > 1) pl._mk = 'win.pill_' + (nMk++);            // soát pixel (do_lech): cụm icon + chữ giữa mặt viên
            return pl;
        }
        /**
         * Nhiều viên (TEST_MAY_V6 ⚪8: cụm lệch +4,8 / -3 / -2,2 px): CỤM icon + chữ "xN" (chuỗi CUỐI của bộ đếm) giữa MẶT viên
         * (ngang; chữ hoa giữa mặt theo dọc), khe icon - chữ như mockup 1 viên (49 px ở chữ hoa 74 -> 0,66 x chữ hoa); hộp icon =
         * hộp alpha ảnh. 1 viên: giữ số đo mockup.
         */
        function center2(ic, lb, fin, pl, g, n) {
            if (nP === 1 || !ic || !lb || ic._missing || !pl) return;
            var pf = HBArt.faceOff('ui', 'pill_reward', pl), cx = pl.getPositionX() + pf.x;
            lb.setPositionY(pl.getPositionY() + pf.y);
            var o = HBArt.bboxOff(ic, g, n), sv = lb._str, cap = W.pillText[2] * tk;
            if (!(o.w > 0)) return;
            ic._mk = lb._mk = 'win.pill_' + (nMk - 1) + '/t';
            lb.setText(fin);
            var tw = lb.inkW() * (lb._sx || 1), g = 0.66 * cap, room = pf.w * 0.9;
            if (o.w + g + tw > room && g + tw > 0) {                 // 3 viên hẹp: cụm vượt 90 % mặt -> thu chữ + khe cho vừa
                var kq = Math.max(0.6, (room - o.w) / (g + tw)), ks = (lb._sx || 1) * kq;
                lb.setScale(ks); lb._sx = lb._sy = ks;
                tw *= kq; g *= kq;
            }
            var x0 = cx - (o.w + g + tw) / 2;
            lb.setText(sv);
            ic.setPositionX(x0 + o.w / 2 - o.x);
            lb.setPositionX(x0 + o.w + g + tw / 2);
        }
        var pill = pillAt(px0);
        var coin = p.art('ui', 'coin', W.coin[0] * pk, px0 + (W.coin[1] - W.pill[3]) * pk, W.coin[2], 6);
        // số xu teal theo mockup (xu đè nửa trái viên nên chữ lệch phải, không theo tâm viên)
        var cl = p.text('x0', HBArt.capSize(W.pillText[2] * tk), px0 + (W.pillText[0] - W.pill[3]) * pk, W.pillText[1], { plain: true, font: HBArt.FONT_T(), color: HBArt.TEAL });
        center2(coin, cl, 'x' + s.coins, pill, 'ui', 'coin');
        HBFx.countUp(cl, 0, s.coins, 0.5, function (v) { return 'x' + v; }, 0.5);
        if (!s.coins) { pill.setVisible(false); cl.setVisible(false); }
        for (var ei = 0; ei < ext.length; ei++) {
            var ex0 = px0 + (ei + 1) * (pw + pg), iw = W.coin[0] * pk, ix = ex0 + (W.coin[1] - W.pill[3]) * pk, ic;
            var epl = pillAt(ex0);
            if (ext[ei][0] === 'duck') {
                ic = HBArt.actor('duck', 'stand', 1);
                var db = HBArt.bboxOff(ic), dk = ic._sx * Math.min(iw / Math.max(1, db.w), iw / Math.max(1, db.h));
                ic._sx = ic._sy = dk; ic.setScale(dk);
                HBArt.atBBox(ic, ix, W.coin[2]);
                p.add(ic, undefined, undefined, 6);
            } else {
                var et = board.evTheme || 'corn', en = et === 'corn' ? 'corn_cob_big' : et + '_big';
                if (!HBArt.has('event', en)) en = 'corn_cob_big';
                ic = p.art('event', en, iw * 0.92, ix, W.coin[2], 6);
            }
            var el2 = p.text('x0', HBArt.capSize(W.pillText[2] * tk), ex0 + (W.pillText[0] - W.pill[3]) * pk, W.pillText[1], { plain: true, font: HBArt.FONT_T(), color: HBArt.TEAL });
            center2(ic, el2, 'x' + ext[ei][1], epl, ext[ei][0] === 'duck' ? null : 'event', ext[ei][0] === 'duck' ? null : en);
            HBFx.popIn(ic, 0.3 + 0.1 * ei, 0.4);
            HBFx.countUp(el2, 0, ext[ei][1], 0.4, function (v) { return 'x' + v; }, 0.6 + 0.1 * ei);
        }
        // thanh rương x/10 (số đo: xem W.bar / W.fill): rãnh kit khớp RÃNH mockup; ruột xanh lấp rãnh, dài theo tiến độ v / 10
        var v0 = s.bar.open ? 9 : Math.max(0, s.bar.v - 1);
        // thanh 3 lớp (anh 24/11: ruột cũ có viền riêng -> 2 viền, ghép lệch): rãnh + ruột ProgressTimer mặt cắt thẳng + viền đè
        var b3 = HBArt.bar3('win', v0 / 10);
        if (b3) {
            p.add(b3, W.bar[3], W.bar[4], 5);
            b3._noStagger = true;
            b3._pt.runAction(cc.sequence(cc.delayTime(0.7), cc.progressFromTo(0.45, v0 * 10, s.bar.v * 10).easing(cc.easeSineOut())));
        }
        var bw = W.bar[0], bh = W.bar[1], tr = b3 ? null : HBArt.nineBox('ui', 'bar_track', bw, bh, W.bar[2], 60);
        if (tr) p.add(tr, W.bar[3] - tr._ao.x, W.bar[4] - tr._ao.y, 5);
        var fw = W.fill[3], fh = W.fill[0], by = W.fill[1];
        var fi = HBArt.info('ui', 'bar_fill'), fb = (fi && fi.bbox) || [0, 0, 1, 1], sF = fh / Math.max(1, fb[3] - fb[1]);
        var fn9 = (fi && fi.nine) || [0, 0, 0, 0], fmin = fi ? (fn9[1] + fn9[3] - (fi.w - (fb[2] - fb[0]))) * sF + 2 : 2;
        function disp(v) { return Math.max(0.08 * fw, fw * v / 10); }
        // dựng 9-slice ĐÚNG bề dài cuối (đầu tròn không méo); lớn dần = co cả node theo x từ bề dài cũ về 1
        if (!b3) {
            var wv = Math.max(fmin, disp(s.bar.v));
            var fill = HBArt.nineBox('ui', 'bar_fill', wv, fh, sF, 50);
            var grow = new cc.Node();
            grow.setPosition(W.fill[2], by);
            HBArt.atBox(fill, wv / 2, 0);
            grow.addChild(fill, 0);
            p.add(grow, undefined, undefined, 6);
            grow._noStagger = true;
            grow.setScaleX(disp(v0) / wv);
            grow.runAction(cc.sequence(cc.delayTime(0.7), cc.scaleTo(0.45, disp(s.bar.v) / wv, 1).easing(cc.easeSineOut())));
        }
        var bl = p.text(v0 + '/10', HBArt.capSize(W.barText[2]), W.barText[0], W.barText[1], { edge: HBArt.BAR_EDGE });
        bl.runAction(cc.sequence(cc.delayTime(1.0), cc.callFunc(function () { bl.setText(s.bar.v + '/10'); })));
        if (HBArt.has('popup', 'glow_disc')) {            // quầng tròn sát thân rương (mockup: mép rương sáng vàng)
            var cd = p.art('popup', 'glow_disc', W.chestGlow[4], W.chestGlow[5], W.chestGlow[6], 4);   // DƯỚI rãnh (z 5): rãnh không mờ
            cd._noStagger = true;
            HBAnim.pulse(cd, 0.05, 1.8);                  // thở theo nhịp tia lóe sau rương (anh 23/11: ánh sáng phải động)
        }
        if (HBArt.has('popup', 'sunburst')) {             // quầng lóe sau rương như mockup: xoay chậm + thở
            var cg = p.art('popup', 'sunburst', W.chestGlow[0], W.chestGlow[1], W.chestGlow[2], 4), kg = cg._sx || cg.getScaleX();
            cg.setOpacity(W.chestGlow[3]);
            cg._noStagger = true;                          // không nảy so le (thở bằng scaleTo riêng)
            cg.runAction(cc.repeatForever(cc.rotateBy(10, 360)));
            cg.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.9, kg * 1.06).easing(cc.easeSineInOut()),
                cc.scaleTo(0.9, kg).easing(cc.easeSineInOut()))));
        }
        var chest = p.art('ui', 'chest', W.chest[0], W.chest[1], W.chest[2], 7);
        if (s.bar.open) chest.runAction(cc.repeatForever(cc.sequence(cc.delayTime(0.5), cc.rotateTo(0.08, 8), cc.rotateTo(0.08, -8), cc.rotateTo(0.08, 0))));
        p.open();
        HBFx.confetti(p.layer, 1080, HH, 40, 3);
        HBSound.play('win');
        board.layer.setVisible(false);
        var coins = s.coins, done = false;
        var toJ = false;                 // ready(s.journey): Journey vừa mở -> CONTINUE / CLAIM x3 vào bản đồ Journey (QA #1)
        function go(lv) {
            if (done) return;
            done = true;
            p.closeFx();
            if (toJ && board.scene.toJourney) board.scene.toJourney();
            else board.scene.startLevel(lv, { fromWin: true });
        }
        var api = {
            pop: p,
            /**
             * Rương mở (màn 9, 19 ...): phủ "Tap to Continue" + rương mở + thưởng (gốc ảnh 15). video (màn tới >= 15,
             * chest_video_start): thay chạm-để-tiếp bằng CLAIM + CLAIM x2 (QC, nhận thêm 1 lần thưởng rương).
             */
            openChest: function (r, next2, video) {
                chest.stopAllActions();
                chest.setRotation(0);
                var q = new HBUi.Pop(board, 0, 0, { panel: false, closable: false, dim: 215 });
                if (HBArt.has('fx', 'rays')) { var ry = q.art('fx', 'rays', 860, 0, 60, 1); ry.runAction(cc.repeatForever(cc.rotateBy(8, 360))); }
                if (HBArt.has('fx', 'glow')) { var cgl = HBAnim.halo(q.box, 0, 60, 640, 0); cgl._noStagger = true; }
                var csp = HBAnim.sparkleRing(q.box, 0, 40, 300, 6, 9);
                for (var cs = 0; cs < csp.length; cs++) csp[cs]._noStagger = true;
                var ch = q.art('ui', 'chest_open', 460, 0, -60, 4);
                HBFx.punch(ch, 1.25);
                // anh 24/11 "rương lên có action các item nhảy ra, nhảy xong rương trống": từng món bật từ miệng rương theo cung lên
                // chỗ của nó (số hiện khi món đáp), món cuối rời rương thì rương đổi sang ảnh rương mở TRỐNG (Codex, popup/chest_empty)
                var rw = rewardRow(q, r, 330, 150), mouth = cc.p(0, 10), t0 = 0.45, gapT = 0.22, fly = 0.5, ri;
                for (ri = 0; ri < rw.length; ri += 2) {
                    (function (ic, lb, dl) {
                        var to = ic.getPosition(), ki = ic.getScaleX(), kl = lb.getScaleX() || 1, ctl = cc.p((mouth.x + to.x) / 2, to.y + 170);
                        ic._noStagger = lb._noStagger = true;
                        ic.setPosition(mouth); ic.setScale(0);
                        lb.setScale(0);
                        ic.runAction(cc.sequence(cc.delayTime(dl), cc.callFunc(function () { HBSound.play('hop', 1.3); }),
                            cc.spawn(cc.bezierTo(fly, [mouth, ctl, to]).easing(cc.easeSineOut()), cc.scaleTo(fly, ki).easing(cc.easeBackOut())),
                            cc.callFunc(function () { HBFx.burst(q.box, to.x, to.y, { n: 6, names: ['sparkle'], r: 110, size: 34, z: 8 }); }),
                            cc.scaleTo(0.08, ki * 1.15), cc.scaleTo(0.12, ki)));
                        lb.runAction(cc.sequence(cc.delayTime(dl + fly), cc.scaleTo(0.2, kl).easing(cc.easeBackOut())));
                    })(rw[ri], rw[ri + 1], t0 + (ri / 2) * gapT);
                }
                if (HBArt.has('popup', 'chest_empty')) {
                    var ce = q.art('popup', 'chest_empty', 460, 0, -60, 4);
                    ce._noStagger = true;
                    ce._mk = 'pop.chest_empty';
                    ce.setOpacity(0);
                    ce.runAction(cc.sequence(cc.delayTime(t0 + (rw.length / 2 - 1) * gapT + fly * 0.4), cc.fadeIn(0.18)));
                    ch.runAction(cc.sequence(cc.delayTime(t0 + (rw.length / 2 - 1) * gapT + fly * 0.4 + 0.12), cc.fadeOut(0.12)));
                }
                if (video) {
                    var busy = false;
                    q.button('green', 330, -185, -560, HBText.CLAIM, function () {
                        if (busy) return;
                        busy = true;
                        q.closeFx(function () { HBSound.play('coin'); next2(); });
                    }, { mk: 'pop.chest_claim' });
                    q.button('orange', 360, 185, -560, HBText.CLAIM_X2, function (b) {
                        if (busy) return;
                        busy = true;
                        b.on = false;
                        HBAds.rewarded('chest_x2', function (ok) {
                            if (!ok) { busy = false; b.on = true; return; }
                            HBMeta.grant(HBSave.get(), r);
                            HBSave.flush();
                            if (typeof HBPopMeta !== 'undefined') HBPopMeta.flyReward(board, q.toStage(0, 330), r);
                            q.layer.runAction(cc.sequence(cc.delayTime(0.8), cc.callFunc(function () { q.closeFx(next2); })));
                        });
                    }, { video: true, h: 150, mk: 'pop.chest_x2' });
                } else {
                    q.text(HBText.TAP_CONTINUE, 50, 0, -560, {});
                    q.tapAnywhere(function () { q.closeFx(function () { HBSound.play('coin'); next2(); }); });
                }
                q.open();
                HBFx.burst(q.box, 0, 40, { n: 16, names: ['sparkle', 'feather'], r: 420, size: 60, z: 8 });
                HBSound.play('chest');
            },
            /**
             * Nút xanh CLAIM x3 (QC thưởng; không có xu thì ẩn) + nút kem CONTINUE -> màn kế. Back = về sảnh.
             * s.extra (Extra Bonus kết màn): nhãn thưởng đè góc phải trên nút CLAIM x3, QC xong nhận thêm. s.trial: tự mở
             * popup Try It Early (HBPopMeta.tryEarly) -> 2 màn thử.
             */
            ready: function (lv, s2) {
                var extra = s2 && s2.extra, trial = s2 && s2.trial && HBText.EL[s2.trial.k] ? s2.trial : null;
                toJ = !!(s2 && s2.journey);
                if (toJ) trial = null;
                if (coins > 0) {
                    var g = p.button('green', W.claim[0], W.claim[3], W.claim[4], HBText.CLAIM + ' x3', function (b) {
                        b.on = false;
                        HBAds.rewarded('win_x3', function (ok) {
                            if (!ok) { b.on = true; return; }
                            HBSave.addCoins(coins * 2);
                            if (extra) {
                                HBMeta.grant(HBSave.get(), extra);
                                if (typeof HBPopMeta !== 'undefined') HBPopMeta.flyReward(board, p.toStage(W.claim[3] + 350, W.claim[4] + 82), extra);
                            }
                            HBSave.flush();
                            HBFx.countUp(cl, coins, coins * 3, 0.5, function (v) { return 'x' + v; }, 0);
                            var c0 = p.toStage(W.coin[1], W.coin[2]);
                            HBFx.flyCoins(board.stage, c0.x, c0.y, 540, (board.TY || board.HH) - 80, 8, function () { HBSound.play('coin'); }, null, 1200);
                            b.node.setVisible(false);
                            p.layer.runAction(cc.sequence(cc.delayTime(1.2), cc.callFunc(function () { go(lv); })));
                        });
                    }, { fit: W.claim, video: true, vicon: ['popup', 'icon_video_white'], iw: W.claimIcon[0], gap: W.claimIcon[1],
                         cap: W.claimIcon[2], fillW: W.claimIcon[3], mk: 'win.btn_claim' });
                    HBFx.popIn(g.node, 0, 0.4, 1);
                    g.node.runAction(cc.sequence(cc.delayTime(0.5), cc.callFunc(function () { HBFx.breathe(g.node, 0.04, 1.3); })));
                    if (extra && typeof HBPopMeta !== 'undefined') {
                        var st = HBPopMeta.sticker(g.node, extra, W.claim[0] * 0.5 - 32, W.claim[1] * 0.5 - 16, 84, 9);   // góc phải trên nút, dưới rương + thanh
                        HBFx.popIn(st, 0.3, 0.3, 1);
                    }
                }
                var cf = coins > 0 ? W.cont : W.claim;
                var c = p.button(coins > 0 ? 'cream' : 'green', cf[0], cf[3], cf[4], HBText.CONTINUE, function () { go(lv); },
                                 { fit: cf, mk: 'win.btn_continue' });
                HBFx.popIn(c.node, 0.12, 0.4, 1);
                // Try It Early = POPUP RIÊNG (anh 24/11: "button try it early ko rõ là try cái gì, button rơi ra ngoài" + "game gốc họ
                // có popup riêng"): bỏ nút dưới CONTINUE; trang thắng hiện xong thì tự mở popup mời (tên + icon phần tử, PLAY / X).
                // Mời lại cách >= 3 lượt thắng (P.trialAsk[k] = số thắng lúc mời) để không bật mỗi màn trong cửa sổ thử.
                if (trial && typeof HBPopMeta !== 'undefined') {
                    var PT = HBSave.get(), ta = PT.trialAsk || (PT.trialAsk = {});
                    if (ta[trial.k] === undefined || (PT.wins | 0) - (ta[trial.k] | 0) >= 3) {
                        ta[trial.k] = PT.wins | 0;
                        HBSave.flush();
                        p.layer.runAction(cc.sequence(cc.delayTime(0.7), cc.callFunc(function () {
                            if (!done && !p.closed) HBPopMeta.tryEarly(board, trial);
                        })));
                    }
                }
                p.onBack = function () { if (done) return; done = true; p.closeFx(); board.toLobby(); };
            }
        };
        // bước kế (achievement / rương / quà) phủ lên sau khi xu đếm + thanh rương chạy xong
        p.layer.runAction(cc.sequence(cc.delayTime(1.3), cc.callFunc(function () { next(); })));
        return api;
    }

    /** Achievement (không thưởng, gốc ảnh 06): nền tối, chữ ACHIEVEMENT / UNLOCKED (kit), huy hiệu loại + tia, số trên bảng. */
    function achievement(board, s, next) {
        var q = new HBUi.Pop(board, 0, 0, { panel: false, closable: false, dim: 225, dimColor: [12, 8, 4] });
        if (HBArt.has('ui', 'title_achievement')) q.art('ui', 'title_achievement', 780, 0, 600, 6);
        else q.text(HBText.ACH_TITLE, 86, 0, 600, { color: [255, 200, 60], edge: [120, 50, 0] });
        if (HBArt.has('ui', 'title_unlocked')) q.art('ui', 'title_unlocked', 520, 0, 480, 6);
        else q.text(HBText.ACH_UNLOCKED, 56, 0, 480, {});
        var r = q.art('fx', 'ach_rays', 900, 0, 120, 1);
        if (r._missing) r = q.art('fx', 'rays', 900, 0, 120, 1);
        r._noStagger = true;
        r.runAction(cc.repeatForever(cc.rotateBy(10, 360)));
        if (HBArt.has('fx', 'glow')) { var ahl = HBAnim.halo(q.box, 0, 130, 700, 0); ahl._noStagger = true; }
        var asp = HBAnim.sparkleRing(q.box, 0, 130, 300, 7, 9);
        for (var aq = 0; aq < asp.length; aq++) asp[aq]._noStagger = true;
        var b = q.art('ui', 'ach_' + s.k, 470, 0, 130, 4);
        if (b._missing) b = q.art('ui', 'ach_daily', 470, 0, 130, 4);
        var it = HBArt.info('ui', 'ach_' + s.k) || HBArt.info('ui', 'ach_daily'), bh = it ? it.h * 470 / it.w : 500;
        q.text(String(s.n), 64, 0, 130 - bh * 0.36, { plain: true, color: HBArt.TEAL });     // bảng kem đáy huy hiệu
        HBFx.punch(b, 1.2);
        var A = HBText.ACH[s.k] || ['', ''];
        q.text(A[0], 56, 0, -230, {});
        q.text(HBText.fmt(A[1], s.n), 44, 0, -310, { color: [255, 210, 70], edge: [90, 30, 0], w: 900 });
        q.text(HBText.TAP_CONTINUE, 46, 0, -540, {});
        q.open();
        HBSound.play('ach');
        HBFx.burst(q.box, 0, 130, { n: 14, names: ['sparkle', 'star'], r: 380, size: 60, z: 8 });
        q.tapAnywhere(function () { q.closeFx(next); });
    }

    /** Daily Streak (gốc ảnh 17): mặt trời mọc + gà, chữ DAILY STREAK (kit), số ngày lớn, dải 7 ngày, bóng thoại, Keep Going. */
    function streak(board, s, next) {
        var q = new HBUi.Pop(board, 0, 0, { panel: false, closable: false, dim: 230, dimColor: [12, 8, 4] });
        // hiện theo thứ tự (anh 24/11 "action gui lỗi, 1 số UI để bé sẵn, chờ 1 lúc mới scale ra rất xấu"): mỗi món ẨN tới lượt rồi
        // nảy từ 0,3 lên cỡ thật; mặt trời -> số -> chữ -> 7 ô trái sang phải (ô + lớp sáng + thứ cùng lượt) -> bóng thoại -> nút.
        // Hoạt cảnh riêng (nhún, thở, punch) chạy SAU khi món đã hiện đủ (không chồng scaleTo)
        // anh 25/11 "Gui daily streak khi click btn ở sảnh action diễn lâu quá": mở để XEM từ sảnh (s.view) -> nhịp hiện x0,4
        // (nút sau ~0,6 s thay vì ~1,5 s), nảy 0,2 s
        var SP = s.view ? 0.4 : 1, POP = s.view ? 0.2 : 0.26;
        function rv(n, d, after) {
            if (!n) return;
            n._noStagger = true;
            var sx = n.getScaleX(), sy = n.getScaleY();
            n.setVisible(false);
            n.setScale(sx * 0.3, sy * 0.3);
            n.runAction(cc.sequence(cc.delayTime(d * SP), cc.show(), cc.scaleTo(POP, sx, sy).easing(cc.easeBackOut()),
                cc.callFunc(function () { if (after) after(n); })));
        }
        var sun = q.art('ui', 'sun_face', 620, 0, 470, 4);
        rv(sun, 0.1, function (n) { HBFx.bob(n, 8, 2.0, 0); });
        var big = q.text(String(s.cur), 150, 0, 210, { color: [255, 206, 60], edge: [140, 60, 0] });
        rv(big, 0.25, function (n) { HBFx.punch(n, 1.25); });
        var ttl = HBArt.has('ui', 'title_daily_streak') ? q.art('ui', 'title_daily_streak', 760, 0, 80, 6)
            : q.text(HBText.STREAK_TITLE, 64, 0, 80, { color: [255, 206, 60], edge: [140, 60, 0] });
        rv(ttl, 0.35);
        // 7 ngày của vòng hiện tại. anh 24/11 "ô nào chưa qua thì cho kiểu disable, đạt được mới sáng": ô ĐÃ ĐẠT sáng (on / hôm nay),
        // ô chưa tới (kể cả hôm nay chưa thắng khi xem từ sảnh) tối + mờ. s.played (mặc định true = vừa thắng hôm nay); s.view từ sảnh
        // truyền played theo P.streak.last. cur 0 (đứt chuỗi) -> vòng mới, chưa ô nào đạt.
        var n = Math.max(0, s.cur | 0), played = s.played !== false && n > 0;
        var got = played ? (n - 1) % 7 + 1 : n % 7, todayIdx = played ? got - 1 : got, first = n - got + 1;
        var now = new Date(), i, W = 128;
        for (i = 0; i < 7; i++) {
            var x = (i - 3) * W, d = new Date(now.getTime() + (i - todayIdx) * 86400000), rw = HBMeta.streakReward(first + i);
            var on = i < got, isToday = i === todayIdx && played;
            var icn = isToday ? 'streak_day_today' : (on ? 'streak_day_on' : (rw ? 'streak_gift' : 'streak_day_off'));
            if (isToday && !HBArt.has('ui', icn)) icn = 'streak_day_on';
            var t = q.art('ui', icn, W - 12, x, -70, 5), td = 0.5 + i * 0.07;
            if (isToday) {
                rv(q.art('ui', 'streak_day_on', (W - 12) * 0.62, x, -70, 6), td);
                rv(t, td, function (n) { HBFx.breathe(n, 0.05, 1.0); });
            } else {
                if (!on) {
                    t.setColor(cc.color(125, 125, 125));          // đục (không lộ viền bóng thoại phía sau), chỉ tối
                    t._mk = 'streak.off';
                }
                rv(t, td);
            }
            var wl = q.text(HBText.WEEK[d.getDay()], 30, x, -150, { color: [255, 236, 200], edge: [110, 58, 12] });
            if (!on) wl.setOpacity(130);
            rv(wl, td);
        }
        var bub = q.art('ui', 'streak_bubble', 760, 0, -290, 4);
        var msg = s.start ? HBText.STREAK_START : HBText.STREAK_MORE;
        var mt = q.text(msg, 38, 0, -270, { plain: true, color: HBArt.TEAL, wrap: 640 });
        rv(bub, 1.05); rv(mt, 1.05);
        if (bub._missing) bub = null;
        if (s.reward) rewardRow(q, s.reward, -420, 90);
        q.button('green', 520, 0, s.reward ? -560 : -470, HBText.KEEP_GOING, function () { q.closeFx(next); }, { size: 60 });
        // còn lại (hàng thưởng, nút) hiện sau bóng thoại
        var rest = q.box.getChildren(), ri, rk = 0;
        for (ri = 0; ri < rest.length; ri++) {
            if (rest[ri]._noStagger || rest[ri] === q.card || rest[ri] === q.rib || rest[ri] === q.dim) continue;
            rv(rest[ri], 1.2 + 0.06 * (rk++));
        }
        q.open();
        HBSound.play('streak');
    }

    /** Màn báo trước QC (gốc ảnh 36): gà mẹ vẫy + câu "Tap the corner button to close the ad...", OK -> interstitial. */
    function adNotice(board, go) {
        var q = new HBUi.Pop(board, 0, 0, { panel: false, closable: false, dim: 225, dimColor: [6, 6, 14] }), done = false;
        q.fitTo(1920, 0);
        function shut() { if (done) return; done = true; q.closeFx(go); }
        if (HBArt.has('fx', 'rays')) { var ry = q.art('fx', 'rays', 820, 0, 420, 1); ry.setOpacity(120); ry.runAction(cc.repeatForever(cc.rotateBy(10, 360))); }
        if (HBArt.has('fx', 'glow')) { var nhl = HBAnim.halo(q.box, 0, 420, 600, 0); nhl._noStagger = true; }
        var nsp = HBAnim.sparkleRing(q.box, 0, 420, 330, 6, 9);
        for (var ns = 0; ns < nsp.length; ns++) nsp[ns]._noStagger = true;
        if (HBArt.has('meta', 'ad_notice_chick')) {
            var ck = q.art('meta', 'ad_notice_chick', 560, 0, 400, 4);
            HBFx.bob(ck, 8, 1.8, 0.3);
        } else { var hw = q.hen('wave', 360, 0, 400, 5); HBAnim.popIn(hw); HBAnim.henIdle(hw, 0.5); }
        var ed = [22, 34, 110];
        q.text(HBText.AD_NOTICE_1, 58, 0, 20, { edge: ed, wrap: 860 });
        q.text(HBText.AD_NOTICE_2, 50, 0, -230, { edge: ed, wrap: 860, color: [255, 255, 255] });
        var tc = q.text(HBText.TAP_CONTINUE, 56, 0, -640, { edge: ed });
        tc.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.6, 120), cc.fadeTo(0.6, 255))));
        q.tapAnywhere(shut);
        q.onBack = shut;
        q.open();
    }

    // ================================================================ trong màn
    /** Cài đặt: 3 dòng Music / Sound / Vibration, công tắc = viên xanh "ON" / xám "OFF" (kit chưa có công tắc riêng). */
    /**
     * Cài đặt theo demo kit/gen/raw/settings_mock.png (anh 24/11 "gui setting xấu quá, đã giống demo chưa"; hàng Support / Privacy /
     * Terms anh bỏ). Số đo bằng script trên mockup 1024 px (x k = 1080 / 1024), tâm khung kem: khung 892 x 720 (bỏ hàng dưới, lề đáy =
     * lề mockup), ruy băng hộp alpha 652 tâm trên tâm khung 390, 3 dải kem (kit popup/settings_row, Codex) 763 x 175 cách 190, nút
     * vuông kit settings/btn_<k>_on|off hộp alpha 160 tâm x -266, chữ teal #17505d chữ hoa 51 trái x -153, công tắc tg_on|off
     * hộp alpha 195 tâm x +246, nút X (373, 334) rộng ảnh 125 (đĩa đỏ 93 như mockup). Chạm cả hàng = bật / tắt.
     */
    var SET_L = { k: 1080 / 1024, card: [892, 720], rib: [652, 390], row: [763, 175, 190, -7.5], icon: [160, -266], text: [51, -153],
                  // close [rộng ẢNH btn_close, x, y] (px mockup 1024): anh 24/11 "button close đỏ bé quá" - cũ 100 = nhầm cỡ đĩa thành rộng
                  // ảnh (đĩa dựng 79 px); đĩa đỏ mockup đo điểm ảnh 93 (x 1,0547 = 98 px 1080) / kit đĩa 142 trên ảnh 191 -> rộng ảnh 125
                  tg: [195, 246], close: [125, 373, 334], color: [23, 80, 93], pad: [26, 22] };   // pad: lề trong suốt khung ui/panel (đo render)
    function settings(owner, inGame) {
        var P = HBSave.get(), S = SET_L, K = S.k, rows = [['music', HBText.MUSIC], ['sound', HBText.SOUND], ['vibrate', HBText.VIBRATE]], i;
        var p = new HBUi.Pop(owner, S.card[0] * K + S.pad[0], S.card[1] * K + S.pad[1], {});
        var ri = HBArt.info('ui', 'ribbon'), rbb = ri && ri.bbox ? ri.bbox[2] - ri.bbox[0] : (ri ? ri.w : 1);
        p.title(HBText.SETTINGS, { size: 66, tt: 'settings', w: S.rib[0] * K * (ri ? ri.w / rbb : 1), dy: S.rib[1] * K - p.h * 0.5 });
        p.button('close', S.close[0] * K, S.close[1] * K, S.close[2] * K, '', function () { p.closeFx(); });
        // ảnh kit theo HỘP ALPHA (bw = rộng hộp alpha px hiển thị), tâm hộp ở (x, y)
        function bb(par, g, n, bw, x, y, z) {
            var it = HBArt.info(g, n), b = it && it.bbox ? it.bbox[2] - it.bbox[0] : (it ? it.w : 1);
            var sp = HBArt.spriteW(g, n, bw * (it ? it.w / b : 1));
            HBArt.atBBox(sp, x, y, g, n);
            par.addChild(sp, z || 0);
            return sp;
        }
        for (i = 0; i < rows.length; i++) {
            (function (k, name, y) {
                bb(p.box, 'popup', 'settings_row', S.row[0] * K, 0, y, 4)._mk = 'set.row';
                var ic = new cc.Node(), tg = new cc.Node();
                ic.setPosition(S.icon[1] * K, y); p.box.addChild(ic, 5);
                tg.setPosition(S.tg[1] * K, y); p.box.addChild(tg, 5);
                tg._sx = tg._sy = 1;
                var lb = HBArt.label(name, HBArt.capSize(S.text[0] * K, true), { plain: true, color: S.color, ax: 0, mk: 'set.label' });
                lb.setPosition(S.text[1] * K, y);
                p.box.addChild(lb, 6);
                function draw() {
                    var on = !!P.set[k];
                    ic.removeAllChildren(true); tg.removeAllChildren(true);
                    bb(ic, 'settings', 'btn_' + k + (on ? '_on' : '_off'), S.icon[0] * K, 0, 0)._mk = 'set.icon';
                    bb(tg, 'settings', on ? 'tg_on' : 'tg_off', S.tg[0] * K, 0, 0)._mk = 'set.toggle';
                }
                draw();
                // chạm CẢ HÀNG (dải kem) = bật / tắt; nút nhún = công tắc
                p.buttons.push({ node: tg, x: 0, y: y, w: S.row[0] * K, h: S.row[1] * K, on: true, sound: 'button', cb: function () {
                    P.set[k] = !P.set[k];
                    HBSave.flush();
                    if (k === 'music') HBSound.music(P.set.music, inGame ? 'game' : 'lobby');
                    if (k === 'vibrate' && P.set.vibrate) HBSound.vibrate(30);
                    draw();
                } });
            })(rows[i][0], rows[i][1], (1 - i) * S.row[2] * K + S.row[3] * K);
        }
        p.open();
        return p;
    }

    function takeBreak(board) {
        // anh 24/11 "button rơi ra khỏi popup": khung cao 860 ôm trọn STAY + LEAVE (đáy LEAVE cách đáy khung ~50); tiêu đề 2 dòng
        // (ttext/taking_a_break: "TAKING / A BREAK?")
        var p = new HBUi.Pop(board, 820, 860, {});
        p.title(HBText.BREAK_TITLE, { size: 62, tt: 'taking_a_break' });
        var hb = p.hen('worried', 260, 0, 150, 5);
        HBAnim.popIn(hb); HBAnim.henIdle(hb, 0.5);
        p.text(HBText.BREAK_BODY, 42, 0, -40, { plain: true, wrap: 700 });
        p.button('green', 480, 0, -180, HBText.STAY, function () { p.closeFx(); }, { size: 60, h: 140 });
        p.button('cream', 360, 0, -315, HBText.LEAVE, function () { p.closeFx(function () { board.toLobby(); }); }, { size: 52, h: 116 });
        p.open();
    }

    /**
     * Sảnh -> menu game (anh 25/11 "thiếu popup confirm khi back về menu game"): cùng khung / tiêu đề / gà mẹ với takeBreak, chữ
     * báo tiến độ đã lưu; STAY đóng, LEAVE -> leave() (HBController.exitGame). Phím back khi popup mở = STAY (HBUi.back).
     */
    function leaveGame(lobby, leave) {
        var p = new HBUi.Pop(lobby, 820, 860, {});
        p.title(HBText.BREAK_TITLE, { size: 62, tt: 'taking_a_break' });
        var hb = p.hen('worried', 260, 0, 150, 5);
        HBAnim.popIn(hb); HBAnim.henIdle(hb, 0.5);
        p.text(HBText.EXIT_BODY, 42, 0, -40, { plain: true, wrap: 700 });
        p.button('green', 480, 0, -180, HBText.STAY, function () { p.closeFx(); }, { size: 60, h: 140 });
        p.button('cream', 360, 0, -315, HBText.LEAVE, function () { p.closeFx(leave); }, { size: 52, h: 116 });
        p.open();
        return p;
    }

    /** Kẹt (solver 'dead', còn <= 6 khay): Help me - lần đầu tặng 3 nam châm (DeadGameFirstShowMagnetCount), sau đó QC lấy 1. */
    function helpMe(board) {
        var P = HBSave.get(), p = new HBUi.Pop(board, 840, 820, { closable: false });
        HBSound.play('fail');
        p.title(HBText.HELP_TITLE, { size: 68, img: 'title_help_me' });
        var hh = p.hen('worried', 300, 0, 150, 5);
        HBAnim.popIn(hh); HBAnim.henIdle(hh, 0.5);
        p.text(HBText.HELP_BODY, 42, 0, -60, { plain: true, wrap: 720 });
        var give = function (n) {
            p.closeFx(function () { board.addBooster('magnet', n); board._settled(); });
        };
        if (P.help.free) {
            p.button('green', 520, 0, -200, HBText.HELP_FREE, function () { P.help.free = false; HBSave.flush(); give(HBTune.rules.deadFirstMagnets); }, { size: 60 });
        } else {
            p.button('green', 520, 0, -200, 'x1', function (b) {
                b.on = false;
                HBAds.rewarded('help', function (ok) { b.on = true; if (ok) give(1); });
            }, { size: 60, video: true });
        }
        p.button('cream', 380, 0, -340, HBText.RESTART, function () { p.closeFx(function () { board.restart(); }); }, { size: 50, h: 116 });
        p.onBack = function () { p.closeFx(function () { board._settled(); }); };
        p.open();
    }

    /** Hết booster: mua bằng xu (giá gốc) hoặc xem QC lấy 1. */
    function buyBooster(board, k) {
        var P = HBSave.get(), price = HBTune.boost[k].price, p = new HBUi.Pop(board, 820, 820, {});
        p.title(HBText.BO[k][0], { size: 68, tt: k });
        p.closeBtn();
        p.art('ui', 'ic_' + k, 260, 0, 170, 5);
        p.text(HBText.BO[k][1], 40, 0, 45, { plain: true, wrap: 700, ay: 1 });
        var coins = p.text(HBText.num(P.coins), 44, 0, -100, { plain: true });
        p.button('green', 500, 0, -215, HBText.BUY + ' ' + price, function () {
            if (!HBSave.spend(price)) { HBUi.toast(board, HBText.NOT_ENOUGH, board.HH / 2 - 420, 1.3); return; }
            HBSound.play('coin');
            p.closeFx(function () { board.addBooster(k, 1); });
        }, { size: 58 });
        p.button('green', 500, 0, -340, HBText.FREE, function (b) {
            b.on = false;
            HBAds.rewarded('booster_' + k, function (ok) { b.on = true; if (ok) p.closeFx(function () { board.addBooster(k, 1); }); });
        }, { size: 58, video: true });
        p.open();
        return coins;
    }

    // ================================================================ sảnh
    /** Ô thưởng: icon (xu = chồng xu, booster = icon booster, nhiều booster = giỏ) + số. */
    function rewardIcon(p, r, x, y, w) {
        var ks = [], k;
        for (k = 0; k < HBMeta.BOOSTERS.length; k++) if (r[HBMeta.BOOSTERS[k]]) ks.push(HBMeta.BOOSTERS[k]);
        var parts = [];
        if (r.coin) parts.push(['coin_stack', 'x' + r.coin]);
        if (ks.length > 1) parts.push(['login_basket', 'x' + ks.length]);
        else if (ks.length === 1) parts.push(['ic_' + ks[0], 'x' + r[ks[0]]]);
        var gap = w * 0.9;
        for (k = 0; k < parts.length; k++) {
            var ix = x + (k - (parts.length - 1) / 2) * gap;
            p.art('ui', parts[k][0], w * 0.8, ix, y + w * 0.05, 5);
            p.text(parts[k][1], w * 0.3, ix + w * 0.2, y - w * 0.36, {});
        }
    }

    /**
     * Chữ "LOGIN REWARDS" GIỮA mặt kem của biển login (TEST_MAY_V4 #4: trước đặt cứng (-20, 700) -> nằm trên mép gỗ, mặt kem
     * trống, chữ "S" chạm gà mẹ). Mặt = chữ nhật lớn nhất trong mặt kem KHÔNG bị gà mẹ che (art.json face, pack_atlas
     * FACE_INSCRIBED). Ảnh chữ kit 1 dòng quá dẹt cho mặt này -> tách 2 dòng "LOGIN" / "REWARDS" tại khe từ (art.json gaps)
     * bằng khung con của chính ảnh (HBArt.part), như gốc 2 dòng; vừa 90 % ngang / 84 % cao mặt.
     */
    function loginTitle(p, hb) {
        var f = HBArt.faceOff('ui', 'login_header', hb), cx = hb.getPositionX() + f.x, cy = hb.getPositionY() + f.y;
        var it = HBArt.has('ui', 'title_login_rewards') ? HBArt.info('ui', 'title_login_rewards') : null;
        var fc = it && it.face, gp = it && it.gaps && it.gaps.length ? it.gaps[0] : null, i;
        if (!fc || !gp || !(f.w > 0)) {
            var t = p.text(HBText.LOGIN_TITLE, 52, cx, cy, { w: (f.w || 520) * 0.9 });
            t._mk = 'pop.login_header/t';
            return;
        }
        var L = [[fc[0], gp[0]], [gp[1], fc[2]]], ih = fc[3] - fc[1], gap = ih * 0.06, ww = Math.max(L[0][1] - L[0][0], L[1][1] - L[1][0]);
        var k = Math.min(f.w * 0.9 / ww, f.h * 0.84 / (2 * ih + gap)), tot = (2 * ih + gap) * k;
        for (i = 0; i < 2; i++) {
            var s = HBArt.part('ui', 'title_login_rewards', L[i][0], fc[1], L[i][1], fc[3]);
            s.setScale(k);
            s._sx = s._sy = k;
            s.setPosition(cx, cy + tot / 2 - ih * k / 2 - i * (ih + gap) * k);
            s._mk = 'pop.login_header/t';
            p.box.addChild(s, 6);
        }
    }

    /**
     * Login 7 ngày - mockup kit/gen/raw/login_mock.png (Codex 24/11 từ kit + ảnh gốc, anh duyệt 24/11). Số đo bằng script trên mockup
     * phóng 1080 (hopbox-tmp/login/meas*.py), toạ độ MOCKUP (px 1080, y xuống) -> box: x - 540, 960 - y; căn đối xứng quanh 540
     * (mockup lệch trái ~5 px). Mảnh Codex cắt từ mockup (kit/gen/raw/lg_header + lg_cards -> meta/login_hdr2, login_today2,
     * login_card2, login_day7b, login_sticker); thẻ / thẻ DAY 7 / tab / nút / nhãn đổi tỉ lệ bằng 9-slice (nineBox), không kéo méo.
     */
    var LOGIN_L = {
        span: 1740,                                    // đỉnh bảng tiêu đề ~92 .. đáy khung 1792 quanh 960
        panel: [23, 358, 1057, 1799],                  // viền gỗ cam ngoài khung (mockup 18..1052 x 358..1792)
        // bảng tiêu đề liền chữ (meta/login_hdr2): 2 đinh bạc mockup (297,5 / 750) x 354 -> rộng ảnh 747, tâm ảnh (542, 257,8)
        hdr: [542, 257.8, 747],
        close: [981, 402.5, 138.2],                    // đĩa đỏ mockup 102 (kit đĩa 141 / ảnh 191)
        // thẻ ngày: viền ngoài 279 x 262 (mockup 402..681 x 505..770 / 825..1080), cột cách 294,5, tâm hàng 637 / 953
        col: [245.5, 540, 834.5], row: [637, 953], card: [289, 270], cardS: 0.775,   // +10 / +8: bù bóng mờ mép kit (đo lại cùng mặt nạ viền)
        // tab DAY: mặt kem 178 x 53 tâm = mép trên thẻ - 5 (mockup 452..630 x 473..526); chữ teal chữ hoa 26
        // anh 24/11 "text day to thêm chút": chữ hoa 26 -> 32 (tab mặt 178 x 53 vẫn đủ chỗ)
        tag: [178, 53, -5], tagCap: 32,
        // thẻ DAY 7: viền ngoài 884 x 325 tâm y 1303,5 (mockup 93..977 x 1141..1466); tab mặt 241 x 56 tâm y 1139, chữ hoa 30
        c7: [894, 335, 1308.5], tag7: [241, 56, 1139], tag7Cap: 36,
        // quà: icon trong hộp [rộng, cao] tâm (tâm thẻ + dx, + dy y xuống); số "xN" mép phải = tâm thẻ + 105, tâm dọc + 79, chữ hoa 41
        icon: [205, 172, -6, -8], num: [105, 79, 41],
        icon7: [540, 262, -25, -4], num7: [301, 81.5, 50],
        // nút: hộp alpha thân [tâm x, tâm y, rộng, cao, tỉ lệ góc] (mockup xanh 94..519, cam 540..983 x 1525..1715)
        claim: [306.5, 1620, 425, 190, 1.22], claimCap: 60,
        // nút cam: máy quay trắng rộng alpha 101 tâm (641,5 , 1615,5) + 2 dòng "EXTRA" / "BONUS" chữ hoa 42 tâm x 845,5, tâm dòng
        // 1588,5 / 1644,5 (mockup); cả cụm dời ngang cho tâm cụm = tâm nút (luật căn giữa mặt nút)
        extra: [762, 1620, 443, 190, 1.22], extraCap: 42, extraCam: [101, 641.5, 1615.5], extraT: [845.5, 1588.5, 1644.5], grpX: [591, 964],
        // nhãn thưởng thêm trên góc phải nút cam: viên vàng 182 x 70 tâm (891, 1523) ; icon xu rộng 80 tâm (845, 1505) ; "xN" chữ hoa 30
        stk: [891, 1523, 182, 70], stkIcon: [845, 1505, 80], stkNum: [965, 1527, 30]
    };
    function login7(owner, done) {
        if (!HBArt.has('meta', 'login_hdr2')) return login7Old(owner, done);
        var P = HBSave.get(), now = HBSave.now(), i, L = LOGIN_L;
        var ready = HBMeta.loginReady(P, now), cells = HBMeta.loginCells(P, now);
        function X(x) { return x - 540; }
        function Y(y) { return 960 - y; }
        var p = new HBUi.Pop(owner, 0, 0, { panel: false });
        p.fitTo(L.span, 20);
        P.login.auto = HBMeta.dayKey(now);
        HBSave.flush();
        p.onClose = function () { if (done) done(); };
        var card = HBArt.atBox(HBArt.nineBox('ui', 'panel', L.panel[2] - L.panel[0], L.panel[3] - L.panel[1], 1, 110),
                               X((L.panel[0] + L.panel[2]) / 2), Y((L.panel[1] + L.panel[3]) / 2));
        p.box.addChild(card, 0);
        p.card = card;
        var hb = HBArt.spriteW('meta', 'login_hdr2', L.hdr[2]);
        hb.setPosition(X(L.hdr[0]), Y(L.hdr[1]));
        hb._mk = 'pop.login_header';
        p.box.addChild(hb, 5);
        HBFx.bob(hb, 4, 2.2, 0.6);
        p.button('close', L.close[2], X(L.close[0]), Y(L.close[1]), '', function () { p.closeFx(); });
        // ảnh kit theo VIỀN NGOÀI (bw x bh) bằng 9-slice; bù phần bóng / quầng ngoài viền (bbox - lõi alpha, px ảnh) x tỉ lệ góc
        function box9(n, bw, bh, k, x, y, z, padX, padY) {
            var nd = HBArt.atBox(HBArt.nineBox('meta', n, bw + padX * k, bh + padY * k, k, 60), X(x), Y(y));
            p.box.addChild(nd, z);
            return nd;
        }
        function tag(x, yc, fw, fh, cap, str, i) {
            var k = fh / 107, t = HBArt.atBox(HBArt.nineBox('meta', 'login_day_tag', fw + 42 * k, fh + 39 * k, k, 30), X(x), Y(yc) - 0.7 * k);
            t._mk = 'pop.day' + i;
            p.box.addChild(t, 6);
            p.text(HBText.DAY + ' ' + i, HBArt.capSize(cap, true), X(x), Y(yc), { plain: true, color: HBArt.TEAL, mk: 'pop.day' + i + '/t' });
        }
        // quà: icon vừa hộp [w, h] (giữ tỉ lệ ảnh) + "xN" trắng viền neo phải
        function reward(r, cx, cy, I, N) {
            var ks = [], k, nm = null, txt = '';
            for (k = 0; k < HBMeta.BOOSTERS.length; k++) if (r[HBMeta.BOOSTERS[k]]) ks.push(HBMeta.BOOSTERS[k]);
            // giỏ DAY 7: anh 24/11 "ô day 7 có thêm rơm như demo" -> giỏ Codex vẽ theo mockup (rơm + khăn ca rô + 3 booster của game)
            if (ks.length > 1) { nm = HBArt.has('meta', 'login_basket2') ? ['meta', 'login_basket2'] : ['ui', 'login_basket']; txt = 'x' + ks.length; }
            else if (r.coin) { nm = ['ui', 'coin_stack']; txt = 'x' + r.coin; }
            else if (ks.length === 1) { nm = ['ui', 'ic_' + ks[0]]; txt = 'x' + r[ks[0]]; }
            if (!nm) return;
            var it = HBArt.info(nm[0], nm[1]), b = it && it.bbox ? it.bbox : [0, 0, it ? it.w : 1, it ? it.h : 1];
            var bw = b[2] - b[0], bh = b[3] - b[1], kk = Math.min(I[0] / Math.max(1, bw), I[1] / Math.max(1, bh));
            var ic = HBArt.spriteW(nm[0], nm[1], (it ? it.w : bw) * kk);
            HBArt.atBBox(ic, X(cx + I[2]), Y(cy + I[3]), nm[0], nm[1]);
            p.box.addChild(ic, 5);
            var lb = HBArt.label(txt, HBArt.capSize(N[2]), { ax: 1 });
            lb.setPosition(X(cx + N[0]), Y(cy + N[1]));
            p.box.addChild(lb, 6);
            return [ic, lb];
        }
        // anh 26/11 "nhận xong vẫn phải có icon ở slot (hiện tại chỉ thấy nút tick)": ô đã nhận = thẻ thường + quà mờ nhẹ +
        // huy hiệu tích xanh (badge/check, như thẻ heo đất đã nhận) GIỮA ô
        // anh 26/11 "2 dấu tick, 1 cái bị chìm ở dưới ... dùng tick không có vòng tròn": thẻ đã nhận KHÔNG dùng login_card_claimed
        // (ảnh vẽ sẵn tích) -> thẻ thường tối đi + tích RỜI meta/login_tick (tách từ chính tích của login_card_claimed, Codex)
        var GOT_DIM = 150, GOT_CARD = 175, CHECK_W = 150, CHECK_W7 = 190;     // anh 26/11 "dấu tick đập vào giữa ô luôn, không để ở góc"
        function dimReward(rn, card) {
            if (card) {                                 // thẻ tối đi (anh 26/11 "slot vừa nhận tối đi")
                if (card.setCascadeColorEnabled) card.setCascadeColorEnabled(true);
                card.setColor(cc.color(GOT_CARD, GOT_CARD, GOT_CARD));
            }
            if (!rn) return;
            for (var q = 0; q < rn.length; q++) {
                if (rn[q].setCascadeColorEnabled) rn[q].setCascadeColorEnabled(true);
                rn[q].setColor(cc.color(GOT_DIM, GOT_DIM, GOT_DIM));
            }
        }
        function check(x, y, stamp, w) {
            var tk = HBArt.has('meta', 'login_tick') ? ['meta', 'login_tick'] : (HBArt.has('badge', 'check') ? ['badge', 'check'] : null);
            if (!tk) return null;
            var cb = HBArt.spriteW(tk[0], tk[1], w || CHECK_W), k0 = cb._sx || 1;
            cb.setPosition(X(x), Y(y));
            cb._mk = 'pop.login_check';
            p.box.addChild(cb, 7);
            if (stamp) {                                // đóng dấu: to + mờ -> nện xuống, nảy nhẹ
                cb._noStagger = true;
                cb.setScale(k0 * 2.4);
                cb.setOpacity(0);
                cb.runAction(cc.spawn(cc.fadeIn(0.12), cc.scaleTo(0.32, k0).easing(cc.easeBackOut())));
            }
            return cb;
        }
        var cellAt = [], rwN = [];
        for (i = 0; i < 7; i++) {
            var r = HBMeta.LOGIN[i], got = cells[i] === 'got', today = cells[i] === 'today', nd;
            if (i < 6) {
                var cx = L.col[i % 3], cy = L.row[Math.floor(i / 3)], cw = L.card[0], chh = L.card[1], kc = L.cardS;
                if (today) nd = box9('login_today2', cw, chh, kc, cx, cy, 3, 77, 78);
                else nd = box9('login_card2', cw, chh, kc, cx, cy, 3, 4, 4);   // đã nhận cũng thẻ thường (tối đi + tích rời)
                nd._cal = cells[i];
                if (today) HBFx.breathe(nd, 0.02, 1.2);
                tag(cx, cy - chh / 2 + L.tag[2], L.tag[0], L.tag[1], L.tagCap, '', i + 1);
                rwN[i] = reward(r, cx, cy, L.icon, L.num);
                cellAt[i] = [cx + L.icon[2], cy + L.icon[3], cx + L.icon[2], cy + L.icon[3], nd];
                if (got) { dimReward(rwN[i], nd); check(cellAt[i][2], cellAt[i][3]); }
            } else {
                var c7 = L.c7;
                nd = box9('login_day7b', c7[0], c7[1], 0.99, 540, c7[2], 3, 4, 3.3);
                nd._cal = cells[i];
                if (today) HBFx.breathe(nd, 0.012, 1.2);
                tag(540, L.tag7[2], L.tag7[0], L.tag7[1], L.tag7Cap, '', 7);
                rwN[i] = reward(r, 540, c7[2], L.icon7, L.num7);
                cellAt[i] = [540 + L.icon7[2], c7[2] + L.icon7[3], 540, c7[2], nd, CHECK_W7];
                if (got) { dimReward(rwN[i], nd); check(cellAt[i][2], cellAt[i][3], false, CHECK_W7); }
            }
        }
        // anh 26/11 "nhận đồ ở login rewards nên có hiệu ứng action, nhận vàng thì bay về slot vàng": ô hôm nay đóng dấu tích,
        // quà nhún + mờ, xu bay lên ô xu sảnh (số đếm lên khi xu chạm), booster bay lên tan; xong mới đóng popup
        var claiming = false;
        function claim(k) {
            if (claiming) return;
            var td = -1, j, c0 = P.coins;
            for (j = 0; j < 7; j++) if (cells[j] === 'today') td = j;
            var got = HBMeta.loginClaim(P, HBSave.now(), k);
            if (!got) { p.closeFx(); return; }
            claiming = true;
            for (j = 0; j < p.buttons.length; j++) p.buttons[j].on = false;
            HBSave.flush();
            if (owner.refresh) owner.refresh();
            var r = {}, q;
            for (q in got) if (got.hasOwnProperty(q)) r[q] = got[q] * (k || 1);
            if (r.coin && owner.coinLabel) {         // số xu sảnh đứng ở số cũ, đếm lên khi xu bay tới
                owner.coinLabel.stopAllActions();
                HBFx.countUp(owner.coinLabel, c0, P.coins, 0.45, null, 0.72);
            }
            HBSound.play('gift');
            var C = td >= 0 ? cellAt[td] : null;
            if (C) {
                C[4].stopAllActions();
                var rn = rwN[td], n;
                for (n = 0; rn && n < rn.length; n++) {
                    var s0 = rn[n].getScale();
                    rn[n].runAction(cc.sequence(cc.scaleTo(0.12, s0 * 1.18).easing(cc.easeSineOut()), cc.scaleTo(0.16, s0).easing(cc.easeSineIn())));
                }
                p.box.runAction(cc.sequence(cc.delayTime(0.22), cc.callFunc(function () {
                    dimReward(rn, C[4]);
                    check(C[2], C[3], true, C[5]);
                })));
                if (typeof HBPopMeta !== 'undefined') HBPopMeta.flyReward(owner, p.toStage(X(C[0]), Y(C[1])), r);
            } else HBSound.play('coin');
            p.box.runAction(cc.sequence(cc.delayTime(1.25), cc.callFunc(function () { p.closeFx(); })));
        }
        if (ready) {
            var C = L.claim, E = L.extra;
            var cb = p.button('green', C[2], X(C[0]), Y(C[1]), HBText.CLAIM, function () { claim(1); },
                              { fit: [C[2], C[3], C[4]], cap: L.claimCap, mk: 'pop.login_claim' });
            cb.node.runAction(cc.sequence(cc.delayTime(0.8), cc.callFunc(function () { HBFx.breathe(cb.node, 0.035, 1.3); })));
            var eb = p.button('orange', E[2], X(E[0]), Y(E[1]), '', function (b) {
                    b.on = false;
                    HBAds.rewarded('login7', function (ok) { b.on = true; if (ok) claim(2); });
                }, { fit: [E[2], E[3], E[4]], mk: 'pop.login_extra' });
            // chữ 2 dòng + máy quay đặt theo mockup (toạ độ trong holder nút: so tâm nút)
            var gdx = E[0] - (L.grpX[0] + L.grpX[1]) / 2, ws = ['EXTRA', 'BONUS'], wi;
            var cam = HBArt.has('popup', 'ad_cam_orange') ? 'ad_cam_orange' : null;
            if (cam) {
                var ci = HBArt.info('popup', cam), cb2 = ci.bbox || [0, 0, ci.w, ci.h];
                var cm = HBArt.spriteW('popup', cam, L.extraCam[0] * ci.w / Math.max(1, cb2[2] - cb2[0]));
                HBArt.atBBox(cm, L.extraCam[1] + gdx - E[0], E[1] - L.extraCam[2], 'popup', cam);
                cm._mk = 'pop.login_extra/t';
                eb.node.addChild(cm, 2);
            }
            for (wi = 0; wi < 2; wi++) {
                var wl = HBArt.label(ws[wi], HBArt.capSize(L.extraCap), { edge: [150, 62, 8], mk: 'pop.login_extra/t' });
                wl.setPosition(L.extraT[0] + gdx - E[0], E[1] - L.extraT[1 + wi]);
                eb.node.addChild(wl, 2);
            }
            // nhãn thưởng thêm (= quà hôm nay thêm 1 lần): viên vàng + icon + "xN", dính góc phải trên nút cam
            var td = -1;
            for (i = 0; i < 7; i++) if (cells[i] === 'today') td = i;
            var rw = td >= 0 ? HBMeta.LOGIN[td] : null;
            if (rw && HBArt.has('meta', 'login_sticker')) {
                var S2 = L.stk, sk = S2[3] / 94;
                var st = HBArt.atBox(HBArt.nineBox('meta', 'login_sticker', S2[2] + 6 * sk, S2[3] + 5 * sk, sk, 30), 0, 0);
                var sn = new cc.Node();
                sn.setPosition(X(S2[0]), Y(S2[1]));
                sn._sx = sn._sy = 1;
                sn.addChild(st, 0);
                p.box.addChild(sn, 8);
                var sic = rw.coin ? ['ui', 'coin_stack'] : null, k2, sx = '';
                if (rw.coin) sx = 'x' + rw.coin;
                else for (k2 = 0; k2 < HBMeta.BOOSTERS.length; k2++) if (rw[HBMeta.BOOSTERS[k2]]) { sic = ['ui', 'ic_' + HBMeta.BOOSTERS[k2]]; sx = 'x' + rw[HBMeta.BOOSTERS[k2]]; break; }
                if (sic) {
                    var si = HBArt.spriteW(sic[0], sic[1], L.stkIcon[2] * ((HBArt.info(sic[0], sic[1]) || { w: 1 }).w /
                        Math.max(1, ((HBArt.info(sic[0], sic[1]) || {}).bbox || [0, 0, 1])[2] - ((HBArt.info(sic[0], sic[1]) || {}).bbox || [0])[0])));
                    HBArt.atBBox(si, L.stkIcon[0] - S2[0], S2[1] - L.stkIcon[1], sic[0], sic[1]);
                    sn.addChild(si, 1);
                    var sl = HBArt.label(sx, HBArt.capSize(L.stkNum[2]), { ax: 1, edge: [150, 62, 8] });
                    sl.setPosition(L.stkNum[0] - S2[0], S2[1] - L.stkNum[1]);
                    sn.addChild(sl, 2);
                }
                sn.runAction(cc.sequence(cc.delayTime(0.9), cc.callFunc(function () { HBFx.breathe(sn, 0.05, 1.0); })));
            }
        } else {
            p.text(HBText.GIFT_DONE, 54, 0, Y(L.claim[1]), { plain: true, wrap: 800 });      // to như Login (anh 25/11)
        }
        p.open();
    }

    /** Login 7 ngày "Farm Calendar" (bảng less): bảng tiêu đề + 6 thẻ ngày (3 x 2) + thẻ ngày 7 rộng; Claim / Extra Bonus (QC x2). */
    function login7Old(owner, done) {
        var P = HBSave.get(), now = HBSave.now(), i;
        var ready = HBMeta.loginReady(P, now), cells = HBMeta.loginCells(P, now);
        // anh 24/11 "làm kiểu gì đây, giống demo ko?" (khoảng trống to giữa DAY 7 và nút; gốc ảnh 61: nút NGAY dưới DAY 7): khung
        // thu 1500 -> 1366, nội dung dời theo mép trên (oY), nút cách đáy thẻ DAY 7 ~40
        var LH = 1366, oY = (1500 - LH) / 2;
        var p = new HBUi.Pop(owner, 940, LH, { dy: -40 });
        P.login.auto = HBMeta.dayKey(now);
        HBSave.flush();
        var hb = p.art('ui', 'login_header', 640, 0, 690 - oY, 5);
        hb._mk = 'pop.login_header';
        loginTitle(p, hb);
        p.closeBtn();
        p.onClose = function () { if (done) done(); };
        for (i = 0; i < 7; i++) {
            var r = HBMeta.LOGIN[i], col = i % 3, row = Math.floor(i / 3), w7 = i === 6;
            var x = w7 ? 0 : -280 + col * 280, y = 390 - oY - row * 330, cw = w7 ? 820 : 260, chh = w7 ? 250 : 300;
            var got = cells[i] === 'got', today = cells[i] === 'today';
            var card = p.add(HBArt.nine('ui', got ? 'cal_done' : (today ? 'cal_on' : (w7 ? 'cal_cell7' : 'cal_cell')), cw, chh, 70), x, y, 3);
            card._cal = cells[i];
            if (today) HBFx.breathe(card, 0.02, 1.2);
            // tab "DAY N": chữ giữa MẶT tab (TEST_MAY_V6 ⚪10: DAY 1 lệch phải 2,5 px - trước đặt theo tâm node, lệch dọc 2 px)
            var ct = p.add(HBArt.nine('ui', 'cal_tag', 170, 64, 30), x, y + chh / 2 - 10, 6), cf = HBArt.faceOff('ui', 'cal_tag', ct);
            ct._mk = 'pop.day' + (i + 1);
            p.text(HBText.DAY + ' ' + (i + 1), 32, x + cf.x, y + chh / 2 - 10 + cf.y, { plain: true, color: HBArt.TEAL,
                   mk: 'pop.day' + (i + 1) + '/t' });
            if (!got) rewardIcon(p, r, x, y - 10, w7 ? 180 : 150);
        }
        function claim(k) {
            HBMeta.loginClaim(P, HBSave.now(), k);
            HBSave.flush();
            if (owner.refresh) owner.refresh();
            HBSound.play('coin');
            p.closeFx();
        }
        if (ready) {
            p.button('green', 380, -210, -500 - oY, HBText.CLAIM, function () { claim(1); }, { size: 58 });
            p.button('orange', 400, 210, -500 - oY, HBText.EXTRA_BONUS, function (b) {
                b.on = false;
                HBAds.rewarded('login7', function (ok) { b.on = true; if (ok) claim(2); });
            }, { size: 50, video: true });
        } else {
            // anh 25/11 "Text come back tomorrow cho to ra hơn, hiện bé quá": 40 -> 58 (cỡ chữ nút CLAIM cùng chỗ)
            p.text(HBText.GIFT_DONE, 58, 0, -480 - oY, { plain: true, wrap: 820 });
        }
        p.open();
    }

    /**
     * Daily Gift - mockup kit/mock916/m_gift.png (Codex 23/11 theo gốc ảnh 62 + kit meta/gift_*; 941 x 1672 -> 1080 x 1920, đo
     * bằng tools/hopbox_ui/pix_blocks.gift). Toạ độ MOCKUP (px 1080, y xuống) -> box: x - 540, 960 - y (box co = 1 ở 1920).
     * Khối: ảnh kit đặt theo hộp ĐẶC TRƯNG đo trên mockup (mảng xanh ruy băng, đĩa đỏ nút X, thân xanh / xám nút, đĩa xanh dấu
     * tích, vạch chia, chồng xu) quy về hộp alpha ảnh kit bằng tỉ lệ đo trên chính ảnh kit nguồn.
     */
    var GIFT_L = {
        span: 1750,                                    // đỉnh ruy băng 127 .. đáy khung 1835 quanh tâm 960 -> box co = 1 ở 1920
        panel: [8, 269, 1067, 1843],                   // hộp alpha kit popup_panel (viền gỗ cam mockup 8..1067 x 269..1835 + bóng 8)
        // tiêu đề = ảnh LIỀN ruy băng + chữ uốn cong (Codex vẽ theo m_gift, popup/rt_daily_gift - luật tiêu đề trên nền cong 23/11):
        // [tâm x, tâm y, cao HỘP ALPHA] = mảng xanh + lá mockup 149..(khuất sau X) x 127..379
        rt: [542.9, 253, 252],
        // ảnh liền thiếu (bản cũ) -> ruy băng kit (mảng xanh 737 x 238 -> 782 x 252: tỉ lệ 1,06; tâm ẢNH) + ảnh chữ kit giữa MẶT
        rib: [540, 244.5, 1.06],
        title: [0.9506],                               // chữ hoa mockup 77 (kit 81 ở tỉ lệ 1); tâm = tâm MẶT ruy băng (luật căn giữa)
        close: [970, 298, 157.1],                      // đĩa đỏ mockup 116 (kit 141 / ảnh 191) -> rộng ảnh 157,1
        glow: [640, 525, 780, 215],                    // quầng sau giỏ [rộng đĩa sáng, tâm y, rộng tia, độ đậm tia] (mockup lóe vàng 260..820)
        basket: [532, 581.5, 0.86],                    // tâm ảnh giỏ kit + tỉ lệ (nơ đỏ mockup 421..660 x 597..800)
        // dòng: hộp NGOÀI (viền + bóng) đo mockup; dòng đang tới lượt cao hơn (mockup vẽ nổi)
        rows: [[62, 801, 1014, 981], [62, 990, 1014, 1171], [62, 1182, 1015, 1373], [62, 1385, 1014, 1566], [62, 1576, 1014, 1761]],
        // khung dòng VIỀN MẢNH (meta/gift_row_soft*, Codex 23/11 theo m_gift - CAN_THEM AF): [ảnh, rộng, cao ảnh nguồn, thân đặc
        // x0 y0 x1 y1 px nguồn]; thân đặc (alpha 255 = thân + viền) cao rowH, ngang = hộp dòng mockup, tâm = tâm hộp (quầng dòng
        // tới lượt thò ra ngoài)
        rowArt: { got: ['gift_row_soft_done', 1446, 283, 10, 7, 1435, 276], on: ['gift_row_soft_on', 1471, 304, 21, 20, 1452, 282],
                  off: ['gift_row_soft', 1457, 268, 10, 5, 1446, 261] },
        rowH: 181,
        // chồng xu (ảnh kit 4 xu chồng + xu to, mockup 3 xu): hộp ALPHA mép trái, cao, đáy so tâm dòng (vàng kim mockup
        // 143..311 x tâm dòng -69..+49)
        // anh 24/11 "icon bên cạnh bị cao, căn lại hết": = mockup (vàng kim cao 118, đáy +49 dưới tâm dòng; trước cao 132 đáy +52)
        coin: [146, 118, 49],
        cnt: [[280.5, 924.5, 41], [283, 1115.2, 41], [282, 1310.8, 43], [279.5, 1508.8, 42], [282, 1701.5, 43]],
        x1: [null, [549, 1116, 42], [546, 1313.2, 43], [544.5, 1509.5, 42], [549, 1702, 42]],     // chữ hoa = cao số "1"
        // booster [tâm x, cao alpha, dời tâm dọc so tâm dòng] theo phần đỏ / xanh / bạc đo mockup (ảnh kit khác nét)
        // anh 24/11 "icon bên cạnh bị cao": cỡ = mockup (cao alpha kẹp 142 / súng 140 / nam châm 118 -> thu nhẹ) nhưng tâm GẦN GIỮA dòng
        // (trước kẹp tâm -27,5 -> ló sát mép trên dòng)
        item: { claw: [457, 128, -8], shrinker: [483, 126, -5], magnet: [450.5, 116, -3] },
        div: [[653, 887.5, 117], [653, 1077.5, 119], [645.5, 1274, 130], [642, 1471.5, 123], [642, 1663.5, 123]],
        // phải theo trạng thái [tâm x, dời tâm dọc so tâm dòng, rộng, cao]: dấu tích = ĐĨA xanh; nút = THÂN xanh / xám
        check: [826.25, -1.25, 104.5, 105.5],
        btn: [829, -1, 308, 117], grey: [827.75, -4, 290.5, 112],
        // chữ "Claim" [chữ hoa, rộng alpha icon máy quay]: cụm icon + chữ giữa MẶT nút (luật căn giữa)
        // anh 24/11 "icon video xấu và sát text claim": máy quay to như mockup (rộng alpha 72), khe 14
        btnT: [43, 72, 14], greyT: [43.2, 0]
    };
    function giftRowY(i) { var r = GIFT_L.rows[i]; return (r[1] + r[3]) / 2; }
    /**
     * Daily Gift "Morning Basket": giỏ tiêu đề + 5 dòng quà nhận tuần tự trong ngày, quà 1 miễn phí, 2-5 xem QC. Wow: nội dung
     * bung so le (Pop.open: từng DÒNG một khối), số xu đếm lên, giỏ nhún + quầng + lấp lánh, nút đang tới lượt thở; nhận: quà
     * bay về HUD, dòng đổi dấu tích (bung + lấp lánh), dòng kế sáng lên + nút xanh bung - tại chỗ, không đóng mở lại.
     */
    function dailyGift(owner, done) {
        var P = HBSave.get(), now = HBSave.now(), idx = HBMeta.giftIdx(P, now), i, L = GIFT_L;
        function X(x) { return x - 540; }
        function Y(y) { return 960 - y; }
        var p = new HBUi.Pop(owner, 0, 0, { panel: false, dim: 150 });
        p.fitTo(L.span, 20);
        P.gift.auto = HBMeta.dayKey(now);
        HBSave.flush();
        p.onClose = function () { if (done) done(); };
        var card = HBArt.atBox(HBArt.nineBox('ui', 'panel', L.panel[2] - L.panel[0], L.panel[3] - L.panel[1], 1, 110),
                               X((L.panel[0] + L.panel[2]) / 2), Y((L.panel[1] + L.panel[3]) / 2));
        p.box.addChild(card, 0);
        p.card = card;
        // giỏ quà + quầng sáng ấm (mockup: lóe vàng sau giỏ) + lấp lánh (bung theo nhịp so le của Pop.open, rồi nhún nhẹ)
        var fxl = new cc.Node();
        fxl._noStagger = true;
        p.add(fxl, 0, 0, 2);
        if (HBArt.has('popup', 'glow_disc')) {
            var gd = HBArt.spriteW('popup', 'glow_disc', L.glow[0]);
            gd.setPosition(X(540), Y(L.glow[1]));
            fxl.addChild(gd, 0);
            HBAnim.pulse(gd, 0.05, 1.8);                  // thở cùng nhịp tia sau giỏ (anh 23/11: ánh sáng phải động)
        }
        if (HBArt.has('popup', 'sunburst')) {
            var sb = HBArt.spriteW('popup', 'sunburst', L.glow[2]), ksb = sb._sx || 1;
            sb.setPosition(X(540), Y(L.glow[1]));
            sb.setOpacity(L.glow[3]);
            fxl.addChild(sb, 1);
            sb.runAction(cc.repeatForever(cc.rotateBy(12, 360)));
            sb.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.9, ksb * 1.06).easing(cc.easeSineInOut()),
                cc.scaleTo(0.9, ksb).easing(cc.easeSineInOut()))));
        }
        HBAnim.sparkles(fxl, [[X(210), Y(470), 46], [X(880), Y(500), 40], [X(300), Y(780), 34], [X(820), Y(760), 38], [X(540), Y(400), 30]], 3);
        var gi = HBArt.info('ui', 'gift_header'), bs = HBArt.spriteW('ui', 'gift_header', (gi ? gi.w : 719) * L.basket[2]);
        bs.setPosition(X(L.basket[0]), Y(L.basket[1]));
        bs._mk = 'pop.gift_basket';
        p.add(bs, undefined, undefined, 3);
        bs.runAction(cc.sequence(cc.delayTime(0.7), cc.callFunc(function () { HBFx.bob(bs, 6, 1.6, 0); })));
        // tiêu đề: ảnh liền ruy băng + chữ (đặt theo hộp alpha); thiếu thì ruy băng kit + ảnh chữ giữa MẶT (như trang thắng)
        var rib, ttl;
        if (HBArt.has('popup', 'rt_daily_gift')) {
            var ti = HBArt.info('popup', 'rt_daily_gift'), tb = ti.bbox || [0, 0, ti.w, ti.h];
            rib = HBArt.spriteA('popup', 'rt_daily_gift', 0, L.rt[2]);
            var kt = rib._sx || 1;
            rib.setPosition(X(L.rt[0]) - ((tb[0] + tb[2]) / 2 - ti.w / 2) * kt, Y(L.rt[1]) + ((tb[1] + tb[3]) / 2 - ti.h / 2) * kt);
            rib._mk = 'pop.ribbon';
            p.box.addChild(rib, 5);
            ttl = rib;
        } else {
            var ri = HBArt.info('ui', 'ribbon');
            rib = HBArt.ui('ribbon', (ri ? ri.w : 754) * L.rib[2]);
            rib.setPosition(X(L.rib[0]), Y(L.rib[1]));
            rib._mk = 'pop.ribbon';
            p.box.addChild(rib, 5);
            var rf = HBArt.faceOff('ui', 'ribbon', rib), tn = HBArt.has('ui', 'title_daily_gift') ? 'title_daily_gift' : null;
            if (tn) {
                ttl = HBArt.ui(tn, HBArt.info('ui', tn).w * L.title[0]);
                var tf = HBArt.faceOff('ui', tn, ttl);
                ttl.setPosition(rib.getPositionX() + rf.x - tf.x, rib.getPositionY() + rf.y - tf.y);
                p.box.addChild(ttl, 6);
                ttl._mk = 'pop.ribbon/t';
            }
        }
        p.rib = rib;
        p.button('close', L.close[2], X(L.close[0]), Y(L.close[1]), '', function () { p.closeFx(); });
        var rowsN = [];
        function claimAt(i) {
            var r = HBMeta.GIFT[i];
            // anh 26/11 "chỉ thấy tiền bay, item booster không phản ứng gì -> bay lên nhẹ rồi biến mất như chỗ khác": bản sao icon
            // booster ĐÚNG chỗ icon trong hàng, nhún rồi bay lên + tan (xu vẫn bay về ô xu)
            var ro = rowsN[i], fl = [], q2;
            if (ro && ro.icons) for (q2 = 0; q2 < ro.icons.length; q2++) {
                var ri = ro.icons[q2];
                fl.push({ k: ri.k, w: ri.n.getScaleX() * (HBArt.info('ui', 'ic_' + ri.k) || { w: 100 }).w * (p.fit || 1),
                          at: p.toStage(ro.node.getPositionX() + ri.n.getPositionX(), ro.node.getPositionY() + ri.n.getPositionY()) });
            }
            if (!HBMeta.giftClaim(P, HBSave.now())) return;
            HBSave.flush();
            if (owner.refresh) owner.refresh();
            HBSound.play('gift');
            if (typeof HBPopMeta !== 'undefined') HBPopMeta.flyReward(owner, p.toStage(X(220), Y(giftRowY(i))), { coin: r.coin });
            for (q2 = 0; q2 < fl.length; q2++) {
                var fb = HBArt.spriteW('ui', 'ic_' + fl[q2].k, fl[q2].w), fk = fb._sx || 1;
                fb.setPosition(fl[q2].at.x, fl[q2].at.y);
                owner.stage.addChild(fb, 1200);
                fb.runAction(cc.sequence(cc.scaleTo(0.12, fk * 1.25).easing(cc.easeSineOut()),
                    cc.spawn(cc.moveBy(0.7, cc.p(0, 240)).easing(cc.easeSineOut()), cc.scaleTo(0.7, fk * 1.05),
                             cc.sequence(cc.delayTime(0.3), cc.fadeOut(0.4))),
                    cc.removeSelf(true)));
            }
            setRow(i, 'got', true);
            if (i + 1 < HBMeta.GIFT.length) setRow(i + 1, 'on', true);
            else doneNote(true);
        }
        // nhận hết 5 quà: lời hẹn mai (chữ teal trên nền kem, dải 1761..1835 dưới dòng 5)
        function doneNote(fx) {
            var dl = HBArt.label(HBText.GIFT_DONE, HBArt.capSize(26, true), { plain: true });
            dl.setPosition(X(540), Y(1797));
            dl._mk = 'pop.gift_done';
            p.box.addChild(dl, 6);
            if (fx) HBFx.popIn(dl, 0.35, 0.6);
        }
        function setRow(i, st, fx) {
            var old = rowsN[i];
            if (old) {
                if (old.btn) { var k = p.buttons.indexOf(old.btn); if (k >= 0) p.buttons.splice(k, 1); old.btn.node.removeFromParent(true); }
                old.node.removeFromParent(true);
            }
            rowsN[i] = buildRow(i, st, fx);
        }
        function buildRow(i, st, fx) {
            var r = HBMeta.GIFT[i], R = L.rows[i], ry = (R[1] + R[3]) / 2, cx = X((R[0] + R[2]) / 2), cy = Y(ry);
            var rw = R[2] - R[0], rh = R[3] - R[1], nd = new cc.Node(), o = { node: nd, btn: null };
            nd.setPosition(cx, cy);
            p.add(nd, undefined, undefined, 3);
            function at(n, x, y, z) { n.setPosition(X(x) - cx, Y(y) - cy); nd.addChild(n, z || 1); return n; }
            var ra = L.rowArt[st], ri = HBArt.info('meta', ra[0]), bg;
            if (ri) {
                var q = ri.w / ra[1], sw = (ra[5] - ra[3]) * q, kR = L.rowH / ((ra[6] - ra[4]) * q);
                bg = HBArt.nine('meta', ra[0], rw + (ri.w - sw) * kR, ri.h * kR, 0, kR);
                bg.setPosition(-((ra[3] + ra[5]) / 2 - ra[1] / 2) * q * kR, ((ra[4] + ra[6]) / 2 - ra[2] / 2) * q * kR);
            } else {                                    // bản cũ: khung viền cam gỗ
                var an = st === 'got' ? 'gift_row_done' : (st === 'on' ? 'gift_row_on' : 'gift_row');
                var ai = HBArt.info('ui', an), ab = (ai && ai.bbox) || [0, 0, 1, 1];
                bg = HBArt.atBox(HBArt.nineBox('ui', an, rw, rh, rh / Math.max(1, ab[3] - ab[1]), 80), 0, 0);
            }
            bg._mk = 'pop.gift_row' + (i + 1);
            nd.addChild(bg, 0);
            // chồng xu: vàng kim kit 11..287 x 11..243 trong ảnh 297 x 268 (tâm vàng kim lệch tâm ảnh +2 / -7 px) -> cao L.coin[1]
            // ảnh kit 297 x 268, alpha 10..287 x 10..258 -> cao alpha L.coin[1]
            var cs;
            if (HBArt.has('meta', 'coin_pile3')) {
                // chồng 3 xu như mockup (meta/coin_pile3, Codex vẽ lại từ m_gift 24/11): hộp alpha mép trái L.coin[0], cao L.coin[1],
                // đáy L.coin[2] dưới tâm dòng
                var pi = HBArt.info('meta', 'coin_pile3'), pb = pi.bbox || [0, 0, pi.w, pi.h], kP = L.coin[1] / (pb[3] - pb[1]);
                cs = HBArt.spriteW('meta', 'coin_pile3', pi.w * kP);
                at(cs, L.coin[0] + (pi.w / 2 - pb[0]) * kP, ry + L.coin[2] - (pb[3] - pi.h / 2) * kP, 1);
            } else {
                var kC = L.coin[1] / 248;
                cs = HBArt.spriteW('ui', 'coin_stack', 297 * kC);
                at(cs, L.coin[0] + (148.5 - 10) * kC, ry + L.coin[2] - (258 - 134) * kC, 1);
            }
            cs._mk = 'pop.gift_coin' + (i + 1);
            var c0 = L.cnt[i], cl = HBArt.label('x' + r.coin, HBArt.capSize(c0[2]), {});
            at(cl, c0[0], c0[1], 3);
            cl._mk = 'pop.gift_cnt' + (i + 1);
            if (fx === 'open') HBFx.countUp(cl, 0, r.coin, 0.45, function (v) { return 'x' + v; }, 0.25 + 0.08 * i);
            var bk = null, kk;
            for (kk = 0; kk < HBMeta.BOOSTERS.length; kk++) if (r[HBMeta.BOOSTERS[kk]]) bk = HBMeta.BOOSTERS[kk];
            if (bk && L.x1[i]) {
                var IT = L.item[bk] || L.item.claw, ii = HBArt.info('ui', 'ic_' + bk), ib = (ii && ii.bbox) || [0, 0, 1, 1];
                var kI = IT[1] / Math.max(1, ib[3] - ib[1]), ic = HBArt.spriteW('ui', 'ic_' + bk, (ii ? ii.w : 100) * kI);
                at(ic, IT[0] - ((ib[0] + ib[2]) / 2 - (ii ? ii.w : 0) / 2) * kI,
                   ry + IT[2] - ((ib[1] + ib[3]) / 2 - (ii ? ii.h : 0) / 2) * kI, 2);
                ic._mk = 'pop.gift_item' + (i + 1);
                o.icons = [{ n: ic, k: bk }];
                var x1 = L.x1[i], xl = HBArt.label('x' + r[bk], HBArt.capSize(x1[2]), {});
                at(xl, x1[0], x1[1], 3);
                xl._mk = 'pop.gift_x1' + (i + 1);
            }
            // vạch chia gỗ: 9-slice dọc rộng 12 (kit cam 37 trong ảnh 59)
            var d0 = L.div[i], dv = HBArt.atBox(HBArt.nineBox('ui', 'gift_divider', 12, d0[2], 12 / 37, 30), 0, 0);
            at(dv, d0[0], d0[1], 1);
            if (st === 'got') {
                // đĩa xanh 202 x 194 trong ảnh 262 x 255 (kit nguồn) -> đĩa mockup 104,5 x 105,5 (dãn dọc 3 %)
                var ck = HBArt.spriteW('badge', 'badge_check', L.check[2] * 262 / 202), kk2 = ck._sx || 1;
                ck._sy = kk2 * (L.check[3] / 194) / (L.check[2] / 202);
                ck.setScaleY(ck._sy);
                at(ck, L.check[0], ry + L.check[1], 3);
                ck._mk = 'pop.gift_check' + (i + 1);
                if (fx === true) {
                    HBFx.popIn(ck, 0.05, 0.3);
                    HBFx.burst(nd, X(L.check[0]) - cx, Y(ry) - cy, { n: 8, names: ['sparkle', 'confetti'], r: 120, size: 40, z: 9 });
                }
            } else {
                var on = st === 'on', B = on ? L.btn : L.grey, T = on ? L.btnT : L.greyT;
                // thân (mảng xanh / xám) trong ảnh kit nguồn [thân x0 y0 x1 y1, alpha x0 y0 x1 y1]: xanh 25..639 x 24..147, alpha
                // 8..655 x 8..164 (663 x 172); xám 36..721 x 30..202, alpha 8..749 x 8..232 (758 x 240)
                var bd = on ? [25, 24, 639, 147, 8, 8, 655, 164] : [36, 30, 721, 202, 8, 8, 749, 232];
                var sB = B[3] / (bd[3] - bd[1]), aw = B[2] + ((bd[6] - bd[4]) - (bd[2] - bd[0])) * sB, ah = (bd[7] - bd[5]) * sB;
                var bcy = ry + B[1] + ((bd[5] + bd[7]) / 2 - (bd[1] + bd[3]) / 2) * sB;
                var b = p.button(on ? 'green' : 'grey', aw, X(B[0]), Y(bcy), (HBText.J && HBText.J.CLAIM) || 'Claim', function (bb) {
                    if (!on || !bb.on) return;
                    if (i === 0) { claimAt(i); return; }
                    bb.on = false;
                    HBAds.rewarded('daily_gift', function (ok) { bb.on = true; if (ok) claimAt(i); });
                }, { fit: [aw, ah, sB], video: on && i > 0, vicon: ['popup', 'icon_video_white'], iw: T[1], gap: T[2] || 4, cap: T[0],
                     mk: 'pop.gift_btn' + (i + 1) });
                b.on = on;
                o.btn = b;
                if (on) {
                    if (fx === true) HBFx.popIn(b.node, 0.1, 0.4, 1);
                    b.node.runAction(cc.sequence(cc.delayTime(0.7), cc.callFunc(function () { HBFx.breathe(b.node, 0.04, 1.2); })));
                }
            }
            if (fx === true) {
                nd.setScale(0.95);
                nd.runAction(cc.scaleTo(0.25, 1).easing(cc.easeBackOut()));
            }
            return o;
        }
        for (i = 0; i < HBMeta.GIFT.length; i++) rowsN.push(buildRow(i, i < idx ? 'got' : (i === idx ? 'on' : 'off'), 'open'));
        if (idx >= HBMeta.GIFT.length) doneNote(false);
        p.open();
        HBFx.confetti(p.layer, 1080, owner.HH, 18, 3);
    }

    return { boosterUnlocked: boosterUnlocked, flyToSlot: flyToSlot, elementIntro: elementIntro, winShow: winShow, levelComplete: levelComplete,
             achievement: achievement, streak: streak, adNotice: adNotice, settings: settings, takeBreak: takeBreak, leaveGame: leaveGame, helpMe: helpMe,
             buyBooster: buyBooster, login7: login7, dailyGift: dailyGift, WIN: WIN, elIcon: elIcon, elName: elName, artBtn: artBtn,
             rewardRow: rewardRow, rewardIcon: rewardIcon };
})();
