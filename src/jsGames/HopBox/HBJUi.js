// FILE: src/jsGames/HopBox/HBJUi.js
/**
 * Journey "Lantern Trail" (cụm 2) - lớp hiển thị: BẢN ĐỒ (mockup kit/mock916_a3/mj_map), popup GIỚI THIỆU (mj_intro), CHALLENGE
 * COMPLETE (mj_complete), MỞ RƯƠNG (mj_chest), móc sảnh (nút JOURNEY). Logic + hồ sơ ở HBJMeta (P.jr).
 *
 * Số đo: tools/hopbox_ui/measure_journey.py -> mock_layout_journey.json (px 1080 x 1920, y XUỐNG; hộp ALPHA [tâm x, tâm y, rộng
 * (, cao)]). Bản đồ: nền jbg/map_top (đỉnh) + jbg/map_loop (ô lặp) xếp dọc, nút đặt theo res/HopBox/journey/map_paths.json
 * (node_xy_suggest của kit, nút 1 dưới cùng -> nút N trên đỉnh). Kéo dọc bằng listener riêng của lớp (ScrollView nuốt chạm trên
 * JSB), quán tính + kẹp mép, tự cuộn tới nút đang tới. HUD cố định: thẻ giờ đợt, nút X (về sảnh), xe rương trên mây + thanh sao
 * (tiến độ rương). Chữ luôn giữa MẶT nền (HBArt.onFace / faceOff), cỡ theo cao chữ hoa mockup (HBArt.capSize).
 *
 * Hợp đồng với bàn (agent phía bàn làm HBBoard):
 *   scene.startJourney(n) -> scene.startLevel(main, {theme: 'journey', jn, lv, time, stars: {s3, s2, s1}})
 *   thắng: HBJUi.won(board, {jn, secs, stars?, items, ducks}) -> HBJMeta.onWin + Challenge Complete + (rương) -> LEVEL N+1 / bản đồ
 *   rời màn: scene.toJourney()
 * Luật JSB: repeatForever ngoài cùng, chỉ runAction trên node đã gắn cha, không DrawNode (mọi hình là ảnh kit), callFunc trước
 * removeSelf.
 */
var HBJUi = (function () {
    var KM = 1080 / 941;                          // ảnh kit 941 px ngang -> khổ 1080
    // ---------------------------------------------------------------- số đo mockup (mock_layout_journey.json)
    var MAP = {
        // HUD: thẻ giờ = viên kit 9-slice NGANG (đồng hồ nướng trong đầu trái) phủ đúng hộp [đồng hồ báo thức .. vành phải] mockup
        timer: [167.5, 72.5, 291, 83], timerCaps: [150, 30], timerText: [205, 69.5, 33], timerSlot: [100, 302],
        close: [1032, 69.5, 96],
        wagon: [574, 181, 522],
        // thanh sao (sao nướng đầu trái): 9-slice ngang, chữ giữa MẶT xanh (art face bỏ sao)
        counter: [550, 326.5, 376, 75], counterCaps: [135, 30], counterCap: 38,
        // nút: rộng hộp alpha; chữ hoa (Baloo, xong: trắng viền xanh đậm / hiện tại: trắng viền cam (MANIFEST) / khoá: nâu nhạt)
        // số nút đang tới: viền nâu mảnh 3 px (mockup đo cao gồm viền: 62,5 = 56,5 + 2 x 3)
        done: 248, cur: 275, lock: 231, ring: 300, doneCap: 69, curCap: 56.5, curOw: 0.033, lockCap: 57.5,
        lockTextDy: -30.5, lockIcon: [0, 48, 76],          // khoá: số dời lên, ổ khoá dưới số [dx, dy xuống, rộng]
        // số GIỮA MẶT nhìn thấy (anh 24/11 "khi unlock phải cho số vào giữa ô tròn", "11 cũng đang thấp"): khoá face kit lấy cả
        // hông / dải bóng đáy -> tâm thấp. Đo ảnh: mặt vòm xanh node_done y 22..155 (tâm 88,5; face 102,5), mặt vàng trên
        // node_current: đo trên ẢNH CHỤP (đĩa vàng trong, không vành: tâm thấp hơn ước lượng mặt trên 31..155) -> 27,5; 59,5 làm
        // số dính mép trên (anh 24/11 "số ô vàng cao lỗi thế") -> dời số lên (px ảnh nút)
        doneNumUp: 14, curNumUp: 27.5,
        stars: [[-71, 68], [0, 75.5], [71, 68]], starW: 78,
        hand: [123, 70.5, 162], bubble: [297, -161.5, 384, 242], bubbleCap: 34, bubbleGap: 50,
        npcW: { blue: 290, pink: 315, green: 300, brown: 280 },
        curAt: 1259                                        // nút đang tới đặt ở y (xuống) như mockup khi tự cuộn
    };
    var INTRO = {
        panel: [536, 1009.5, 990, 1501, 1.7], plaque: [538.5, 207.5, 635, 221, 1.8], title: 0.88,
        picture: [536, 764, 928], textBox: [534.5, 1332, 867, 240, 0.9], textCap: 44, textGap: 62.75, textW: 690,
        go: [536, 1594, 786, 228], goCap: 89, timer: [533.5, 1835, 369, 116], timerText: [561, 1833.5, 54.5], timerSlot: [455, 702],
        // kit đợt 6 (O): biển VÀNG 2 chùm lá jl_title_plaque_gold (nguồn 1462 x 458, thân vàng tâm 728,5 / 223,5 - đo mặt nạ không
        // xanh lá): tâm thân vàng vào tâm hộp biển mockup, tỉ lệ đều 0,55 px / px nguồn (giữa khớp CAO 0,518 và khớp RỘNG 0,586
        // phần vàng giữa 2 chùm lá); chữ LANTERN / TRAIL 2 dòng rộng 503 (khớp mẫu mockup) giữa MẶT biển
        gold: [538.5, 207.5, 0.55], goldBody: [728.5, 223.5], goldSrcW: 1462, title2: 503
    };
    var DONE = {
        panel: [537, 1068.5, 960, 1499, 1.55], title: [539, 248.5, 596], garland: [540, 60, 700],
        stars: [[311, 539.5, 190], [537.5, 478.5, 241], [763, 539.5, 190]], burst: [540, 500, 560],
        // viên vật nhặt [tâm x, tâm y, rộng, cao]; chữ "xN" tâm cách mép PHẢI viên 95 (y -6), icon tâm cách mép TRÁI 94 (bắp y +13)
        hi5: [532.5, 831.5, 621], pills: [[356.5, 1127, 323, 148], [707, 1127, 344, 148]], pillText: [95, -6, 64],
        pillIcon: [94, 13, 92], duckIcon: [94, 0, 92],
        // thanh rương: hộp alpha ngoài [203 (khuất sau xu) .. 784] x [1245 .. 1360], tỉ lệ góc 0,92; chữ "a/b" giữa mặt rãnh
        coin: [182.5, 1304, 169], chest: [853.5, 1291.5, 193], track: [493.5, 1302.5, 581, 115, 0.92], trackCap: 49,
        enc: [534.5, 1492.5, 841, 175, 0.9], encCap: 40, encDy: [-30, 30], encW: 780,
        // anh 24/11 "button level chạm viền dưới": nút LEVEL 692 x 198 tâm 1712 (đáy 1811, sát gờ trong khung ~1775) -> 620 x 172
        // tâm 1668 (đáy 1754, cách gờ ~20; đỉnh 1582 dưới khung câu khen 1580)
        // anh 25/11 "button hơi thấp xuống 1 xíu để đỡ đè slot phía trên và cũng ko được chạm vào border bên dưới": đo điểm ảnh
        // (hopbox-tmp/safe jcomplete_1, cột x 300): khe trên tới khung câu khen 6 px, khe dưới tới gờ vàng khung 42 px -> hạ 18 (2 khe 24)
        next: [533, 1686, 620, 172], nextCap: 68,
        // kit đợt 6 (Q): ruy băng đỏ jl_title_ribbon sau chữ tiêu đề - rộng alpha 860, TÂM MẶT ruy băng = tâm chữ tiêu đề;
        // (U) thanh rương jl_chest_track (9-slice, cao alpha 115 -> tỉ lệ góc 115 / 190) + ruột jl_chest_fill vừa MẶT rãnh
        ribbon: 860, trackJ: 115 / 190
    };
    var CHEST = {
        k: 0.7,
        // phần thưởng: tâm [x, y]; chữ "xN" tâm y 525 (đỉnh chữ 499 như mockup), x = tâm món + lệch theo món (xu +8,5, thư +3,5)
        chest: [518, 976.5, 689], burst: [518, 840, 720], items: [[318.5, 377.5], [748, 376.5]], itemBox: [235, 239],
        itemText: [525, 55.5], itemDx: { coin: 8.5, paper: 3.5 }, glow: 380,
        pill: [571, 1358, 294, 100, 0.8], pillCoin: [486.5, 1354.5, 97], pillText: [614.5, 1352.5, 49],
        // Extra Bonus: icon + khe 41 + chữ (cỡ chữ hoa 62 như mockup, KHÔNG thu) thành một khối giữa mặt nút; icon kit vuông 100
        // (mockup máy quay trắng 140 x 69 - kit chưa có)
        extra: [539, 1482.5, 816, 243], extraCap: 62, video: [100, 41], claim: [538, 1734, 748, 212], claimCap: 77.5,
        // rương có booster (gốc ảnh 116): viên rộng thêm [thêm, rộng icon booster, tâm icon / tâm chữ "xN" cách tâm chữ xu]
        pillBo: [170, 86, 118, 196],
        // kit đợt 6: (R) vòng thưởng jl_reward_ring (mockup 128..518 / 555..942 x 210..600: tâm y 405, rộng alpha 390, tâm x = tâm món
        // + 2,5); (S) máy quay trắng popup/icon_video_white rộng alpha 143 (khớp mẫu mockup 210..353), khe 39 tới chữ (392);
        // (T) cuộn thư NẰM NGANG rộng 296 x 212 (khớp mẫu 600..896 x 274..486), tia sáng sau rương xoay chậm 20 s / vòng
        ring: [405, 390, 2.5], videoW: [143, 39], scroll: [380, 296, 212], burstT: 20,
        // anh 25/11 (máy thật) "các UI vẫn đang sát nhau quá": cả khối thu k 0,7 làm khe mockup co theo (đo bản dựng 1080 x 2160:
        // vòng thưởng - rương 26 px, viên x60 chạm đáy rương, Extra Bonus - Claim 20 px) mà trên / dưới khối trống. Giữ cỡ từng món,
        // dời từng CỤM theo y (px mockup, + = xuống): vòng thưởng, rương (+ tia), viên x60 + Extra Bonus (viên vẫn đè mép nút), Claim
        dy: { items: -70, chest: -20, extra: 65, claim: 115 }
    };
    /** Bản sao CHEST đã dời cụm theo CHEST.dy (toạ độ y px mockup). */
    function chestLayout() {
        var C = {}, k, D = CHEST.dy;
        for (k in CHEST) if (CHEST.hasOwnProperty(k)) C[k] = CHEST[k];
        function sh(a, i, d) { a = a.slice(0); a[i] += d; return a; }
        C.items = [sh(CHEST.items[0], 1, D.items), sh(CHEST.items[1], 1, D.items)];
        C.ring = sh(CHEST.ring, 0, D.items);
        C.itemText = sh(CHEST.itemText, 0, D.items);
        C.scroll = sh(CHEST.scroll, 0, D.items);
        C.chest = sh(CHEST.chest, 1, D.chest);
        C.burst = sh(CHEST.burst, 1, D.chest);
        C.pill = sh(CHEST.pill, 1, D.extra);
        C.pillCoin = sh(CHEST.pillCoin, 1, D.extra);
        C.pillText = sh(CHEST.pillText, 1, D.extra);
        C.extra = sh(CHEST.extra, 1, D.extra);
        C.claim = sh(CHEST.claim, 1, D.claim);
        return C;
    }
    // màu chữ (lấy mẫu mockup): viền xanh nút / cam nút / tím than (thẻ giờ, thanh sao, "x60") / nâu thanh rương; chữ trên nền kem
    // = TEAL đậm (luật anh: cấm chữ nâu đen trên nền kem - mockup vẽ nâu đen); số % xanh lá như mockup
    var GREEN_D = [3, 57, 5], ORANGE_D = [150, 62, 8], NAVY_D = [24, 18, 60], BAR_D = [45, 25, 5], TEAL = HBArt.TEAL || [23, 80, 93];
    var PCT = [36, 150, 24], DONE_D = [16, 90, 12], CUR_C = [165, 88, 14], CUR_D = [100, 38, 4], LOCK_C = [100, 58, 24];

    // ---------------------------------------------------------------- tiện ích dựng
    /** Sprite (g, n) mà HỘP ALPHA rộng aw px, tâm hộp alpha ở (x, y) (toạ độ cha). */
    function art(g, n, aw, x, y) {
        var s = HBArt.spriteA(g, n, aw);
        if (x !== undefined) HBArt.atBBox(s, x, y, g, n);
        return s;
    }
    /** Sprite vừa khung (bw x bh) giữ tỉ lệ (hộp alpha). */
    function artFit(g, n, bw, bh, x, y) {
        var it = HBArt.info(g, n), b = it && it.bbox ? it.bbox : (it ? [0, 0, it.w, it.h] : [0, 0, 1, 1]);
        var aw = b[2] - b[0], ah = b[3] - b[1], k = Math.min(bw / Math.max(1, aw), bh / Math.max(1, ah));
        return art(g, n, aw * k, x, y);
    }
    /**
     * 9-slice NGANG (thân giãn ngang, cao giữ tỉ lệ): ảnh có icon nướng ở đầu trái (thẻ giờ, thanh sao) mà art.json không có
     * `nine` -> lề trái capL / phải capR (px ảnh) giữ nguyên, hộp alpha đúng bw x bh. Thiếu Scale9 -> sprite kéo ngang.
     */
    function nineH(g, n, bw, bh, capL, capR) {
        var it = HBArt.info(g, n), p = HBArt.path(g, n);
        if (!it || !p) { var e = new cc.Node(); e._missing = true; e._sx = e._sy = 1; e._ao = { x: 0, y: 0 }; return e; }
        var W = it.w, H = it.h, b = it.bbox || [0, 0, W, H], k = bh / Math.max(1, b[3] - b[1]);
        var cw = bw / k + (W - (b[2] - b[0])), nd;
        if (typeof ccui === 'undefined' || !ccui.Scale9Sprite) {
            nd = HBArt.band(g, n, cw * k, H * k);
        } else {
            nd = it.r ? new ccui.Scale9Sprite(p, cc.rect(it.r[0], it.r[1], it.r[2], it.r[3])) : new ccui.Scale9Sprite(p);
            nd.setCapInsets(cc.rect(capL, 2, Math.max(1, W - capL - capR), H - 4));
            nd.setContentSize(cc.size(Math.round(cw), H));
            nd.setAnchorPoint(cc.p(0.5, 0.5));
            nd.setScale(k);
            nd._sx = nd._sy = k;
            nd._nineK = k; nd._cw = Math.round(cw) * k; nd._ch = H * k;
            nd._ins = [capL, 2, capR, 2];
        }
        nd._ao = { x: k * (b[0] - (W - b[2])) / 2, y: -k * (b[1] - (H - b[3])) / 2 };
        return nd;
    }
    /** 9-slice kit theo hộp alpha [cx, cy, w, h, tỉ lệ góc] (y lên đã đổi) -> node đặt sẵn. */
    function nineAt(g, n, a, x, y, cap) { return HBArt.atBox(HBArt.nineBox(g, n, a[2], a[3], a[4] || a[3] / 156, cap || 60), x, y); }
    /**
     * Chữ giờ trong ô có icon nướng đầu trái: tâm tại cx (toạ độ mockup) nếu vừa ô [x0, x1], dài hơn thì dời vào trong ô (không
     * đè icon), dài hơn cả ô thì thu đều. setText -> gọi lại lb.place().
     */
    function inSlot(lb, cx, x0, x1) {
        lb.place = function () {
            var w = lb.inkW() * (lb._sx || 1);
            if (w > x1 - x0) { HBArt.fit(lb, (x1 - x0) * lb.textW() / Math.max(1, lb.inkW())); w = x1 - x0; }
            lb.setPositionX(Math.max(x0 + w / 2, Math.min(x1 - w / 2, cx)));
        };
        lb.place();
        return lb;
    }
    function lbl(str, cap, o) { return HBArt.label(str, HBArt.capSize(cap, !!(o && o.plain && !o.font)), o); }
    function plain(col) { return { plain: true, font: HBArt.FONT_T(), color: col || TEAL }; }
    /** Bẻ dòng theo từ cho vừa maxW (đo bằng chính nhãn). */
    function wrapLines(str, size, maxW, o) {
        var words = String(str).split(' '), lines = [], cur = '', i, t = HBArt.label('', size, o);
        for (i = 0; i < words.length; i++) {
            var cand = cur ? cur + ' ' + words[i] : words[i];
            t.setText(cand);
            if (cur && t.textW() > maxW) { lines.push(cur); cur = words[i]; } else cur = cand;
        }
        if (cur) lines.push(cur);
        return lines;
    }
    /**
     * Nút viên 9-slice (xanh / cam) theo hộp alpha mockup [cx, cy, rộng, cao]; chữ (+ icon video) thành MỘT khối giữa MẶT nút.
     * video = [rộng hộp alpha icon, khe icon - chữ] (đo mockup): icon trắng ad_icon_play_white (mockup: máy quay trắng trơn, kit
     * chưa có - CAN_THEM Journey).
     */
    function pillBtn(parent, kind, a, str, cap, mk, video) {
        var art2 = kind === 'orange' ? 'btn_orange' : 'btn_green', holder = new cc.Node(), it = HBArt.info('ui', art2);
        var ah = it && it.bbox ? it.bbox[3] - it.bbox[1] : 156;
        holder.setPosition(a[0], a[1]);
        holder._sx = holder._sy = 1;
        parent.addChild(holder, 7);
        var bg = HBArt.atBox(HBArt.nineBox('ui', art2, a[2], a[3], a[3] / ah, 60), 0, 0);
        bg._mk = mk;
        holder.addChild(bg, 0);
        var fc = HBArt.faceOff('ui', art2, bg);
        fc.x += bg.getPositionX(); fc.y += bg.getPositionY();
        var edge = kind === 'orange' ? ORANGE_D : GREEN_D, ih = video ? video[0] : 0, gap = video ? video[1] : 0;
        var lb = lbl(str, cap, { edge: edge, w: fc.w * 0.94 - ih - gap, mk: mk + '/t' }), tw = lb.inkW() * lb._sx;
        var x0 = fc.x - (ih + gap + tw) / 2;
        lb.setPosition(x0 + ih + gap + tw / 2, fc.y);
        holder.addChild(lb, 2);
        if (video) {
            // máy quay TRẮNG ĐẶC viền theo màu nút (popup/ad_cam_<màu>, dùng chung mọi nút QC - CAN_THEM Y); bản cũ: kit đợt 6
            var cam = 'ad_cam_' + (kind === 'orange' ? 'orange' : 'green');
            var vn = HBArt.has('popup', cam) ? ['popup', cam] : (HBArt.has('popup', 'icon_video_white') ? ['popup', 'icon_video_white'] :
                     (HBArt.has('popup', 'ad_icon_play_white') ? ['popup', 'ad_icon_play_white'] : ['badge', 'badge_video']));
            var ic = art(vn[0], vn[1], ih, x0 + ih / 2, fc.y);
            ic._mk = mk + '/t';
            holder.addChild(ic, 2);
        }
        holder.bg = bg; holder.label = lb;
        HBAnim.shine(holder, 'ui', art2, bg, 1);
        return holder;
    }
    function sparkleAround(parent, cx, cy, r, n, z) {
        var pts = [], i;
        for (i = 0; i < n; i++) {
            var a = (i / n) * Math.PI * 2 + 0.4;
            pts.push([cx + Math.cos(a) * r * (0.8 + 0.25 * (i % 2)), cy + Math.sin(a) * r * 0.7, 34 + (i % 3) * 12]);
        }
        return HBAnim.sparkles(parent, pts, z || 8);
    }
    /** Tia sáng xoay chậm mãi (ảnh kit). */
    function burst(parent, g, n, w, x, y, z, op, t) {
        var b = HBArt.spriteW(g, n, w);
        b.setPosition(x, y);
        b.setOpacity(op || 200);
        parent.addChild(b, z || 0);
        b.runAction(cc.repeatForever(cc.rotateBy(t || 14, 360)));
        return b;
    }
    /** Nhân vật đứng (neo CHÂN): thở scaleY + lắc nhẹ + thỉnh thoảng nhún nhảy (lệch pha theo i). */
    function npcIdle(n, i) {
        var sx = n._sx || 1, sy = n._sy || 1, t = 1.1 + (i % 3) * 0.15;
        n.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(t, sx * 1.015, sy * 1.035).easing(cc.easeSineInOut()),
            cc.scaleTo(t, sx, sy).easing(cc.easeSineInOut()))));
        n.runAction(cc.repeatForever(cc.sequence(cc.delayTime(2.2 + (i % 4) * 0.9), cc.rotateTo(0.35, i % 2 ? 4 : -4).easing(cc.easeSineInOut()),
            cc.rotateTo(0.5, 0).easing(cc.easeSineInOut()), cc.delayTime(1.4),
            cc.moveBy(0.16, cc.p(0, 22)).easing(cc.easeOut(2)), cc.moveBy(0.16, cc.p(0, -22)).easing(cc.easeIn(2)),
            cc.moveBy(0.12, cc.p(0, 10)).easing(cc.easeOut(2)), cc.moveBy(0.12, cc.p(0, -10)).easing(cc.easeIn(2)))));
    }
    function twinkle(n, i) {
        var op = 200, t = 0.9 + (i % 4) * 0.35;
        n.setOpacity(op);
        n.runAction(cc.repeatForever(cc.sequence(cc.delayTime((i * 0.37) % 1.5), cc.fadeTo(t, 60), cc.fadeTo(t, 230))));
        n.runAction(cc.repeatForever(cc.sequence(cc.moveBy(2.4 + (i % 3) * 0.5, cc.p(14, 18)).easing(cc.easeSineInOut()),
            cc.moveBy(2.4 + (i % 3) * 0.5, cc.p(-14, -18)).easing(cc.easeSineInOut()))));
    }

    // ---------------------------------------------------------------- dữ liệu bản đồ
    var _paths = null, _fresh = 0;          // _fresh: nút vừa mở khoá (won -> bản đồ chạy hoạt cảnh mở)
    function paths() {
        if (_paths) return _paths;
        var t = '';
        try {
            if (HBJMeta.readText) t = HBJMeta.readText('res/HopBox/journey/map_paths.json');
            else if (typeof HBLevels !== 'undefined' && HBLevels.readText) t = HBLevels.readText('res/HopBox/journey/map_paths.json');
            else if (typeof jsb !== 'undefined' && jsb.fileUtils) t = jsb.fileUtils.getStringFromFile('res/HopBox/journey/map_paths.json');
        } catch (e) { t = ''; }
        try { _paths = t ? JSON.parse(t) : null; } catch (e2) { _paths = null; }
        if (!_paths) {
            _paths = { top: { size: [941, 1672], nodes: [[548, 1576], [390, 1368], [509, 1144], [540, 936], [288, 832], [503, 688], [672, 528], [388, 416]] },
                       loop: { size: [941, 1222], nodes: [[545, 1136], [390, 920], [498, 696], [568, 496], [291, 384], [524, 232], [696, 80]] } };
        }
        return _paths;
    }
    // trang trí theo ô (px ảnh kit 941, y xuống từ đỉnh ô): gà NPC [loại, x, y chân] trên cỏ cạnh đường mòn, đom đóm [x, y]
    // NPC đứng trên cỏ KHÔNG chạm nút màn (anh 24/11 "còn bị nút level đè"): hộp NPC (rộng ~260, cao ~290 px ảnh trên chân)
    // tránh hộp mọi nút (+-108, sao dưới +100) của map_paths; ảnh NPC đã bỏ mô cỏ dưới chân (Codex)
    var DECO = {
        top: { npc: [['blue', 120, 1290], ['pink', 800, 1290]], fly: [[150, 600], [820, 420], [700, 880], [260, 1250], [880, 1180], [120, 1500]] },
        loop: [{ npc: [['green', 150, 800], ['brown', 815, 640]], fly: [[110, 250], [840, 320], [760, 760], [200, 980]] },
               { npc: [['pink', 150, 800], ['blue', 815, 640]], fly: [[160, 160], [860, 600], [120, 820], [790, 1000]] }]
    };

    // ================================================================ BẢN ĐỒ
    var Map = cc.Layer.extend({
        ctor: function (scene, o) {
            this._super();
            this.scene = scene;
            this.o = o || {};
            var self = this;
            var vs = cc.director && cc.director.getVisibleSize ? cc.director.getVisibleSize() : cc.winSize;
            var vo = cc.director && cc.director.getVisibleOrigin ? cc.director.getVisibleOrigin() : cc.p(0, 0);
            this.K = vs.width / 1080;
            this.HH = vs.height / this.K;
            this.ST = HBArt.safeTop(this.HH); this.TY = this.HH - this.ST;      // HUD dưới tai thỏ / lỗ camera
            HBArt.setStageScale(this.K);
            HBArt.setTheme('main');
            this.u = Math.max(0.62, Math.min(1, this.HH / 1920));
            this.addChild(new cc.LayerColor(cc.color(22, 24, 58, 255), cc.winSize.width + 4, cc.winSize.height + 4), -1);
            this.stage = new cc.Node();
            this.stage.setScale(this.K);
            this.stage.setPosition(vo.x, vo.y);
            this.addChild(this.stage);
            this.pops = [];
            this.btns = [];
            var P = HBSave.get();
            this.J = HBJMeta.ensure(P, HBSave.now());
            HBSave.flush();
            this.N = HBJMeta.count(P);
            this._layout();
            this._buildMap();
            this._buildHud();
            // cuộn tới nút mang tay chỉ (_focus; thường = HBJMeta.current - chỉ khác khi cheat mở hết nút)
            var cur = this._focus || HBJMeta.current(P), fresh = _fresh === cur && cur > 1;
            _fresh = 0;
            this.scroll = this._targetScroll(fresh ? cur - 1 : cur);
            if (fresh) { this._autoTo = this._targetScroll(cur); this._autoDelay = 0.35; this._unlockFx(cur); }
            this.vel = 0;
            this._applyScroll();
            cc.eventManager.addListener(cc.EventListener.create({
                event: cc.EventListener.TOUCH_ONE_BY_ONE,
                swallowTouches: true,
                onTouchBegan: function (t) { HBTouchPin.hold(t); return self._touch('began', t.getLocation()); },
                onTouchMoved: function (t) { self._touch('moved', t.getLocation()); },
                onTouchEnded: function (t) { self._touch('ended', t.getLocation()); },
                onTouchCancelled: function (t) { self._touch('ended', t.getLocation()); }
            }), this);
            this.scheduleUpdate();
        },

        onEnter: function () {
            this._super();
            var self = this;
            HBAds.hideBanner();
            HBSound.music(true, 'jmap');                      // bản đồ Journey: nhạc đèn lồng (m_lantern)
            if (!this.J.seenIntro) {
                this.runAction(cc.sequence(cc.delayTime(0.35), cc.callFunc(function () { intro(self); })));
            }
        },

        /** Ô bản đồ (toạ độ map: y LÊN từ đáy ô lặp dưới cùng) + vị trí nút 1..N. */
        _layout: function () {
            var PT = paths(), N = this.N, hl = PT.loop.size[1] * KM, ht = PT.top.size[1] * KM, nTop = PT.top.nodes.length;
            var nLoop = PT.loop.nodes.length, L = Math.max(0, Math.ceil((N - nTop) / nLoop)), pos = [], n;
            this.hl = hl; this.ht = ht; this.L = L;
            this.mapH = L * hl + ht;
            for (n = 1; n <= N; n++) {
                var k = N - n, p;
                if (k < nTop) {
                    p = PT.top.nodes[nTop - 1 - k];
                    pos[n] = { x: p[0] * KM, y: L * hl + (PT.top.size[1] - p[1]) * KM };
                } else {
                    var k2 = k - nTop, tile = L - 1 - Math.floor(k2 / nLoop);
                    p = PT.loop.nodes[nLoop - 1 - (k2 % nLoop)];
                    pos[n] = { x: p[0] * KM, y: tile * hl + (PT.loop.size[1] - p[1]) * KM };
                }
            }
            this.pos = pos;
            this.minScroll = Math.max(0, Math.min(this.mapH - this.HH, (pos[1] ? pos[1].y : 0) - 760));
            this.maxScroll = Math.max(this.minScroll, this.mapH - this.HH);
        },

        _buildMap: function () {
            var self = this, P = HBSave.get(), i, k;
            this.mapN = new cc.Node();
            this.stage.addChild(this.mapN, 0);
            // nền: ô lặp từ dưới lên + đoạn đầu trên đỉnh (ảnh rời jbg, 941 -> 1080)
            for (i = 0; i <= this.L; i++) {
                var top = i === this.L, bg = HBArt.sprite('jbg', top ? 'map_top' : 'map_loop', KM);
                bg.setAnchorPoint(0.5, 0);
                bg.setPosition(540, i * this.hl);
                this.mapN.addChild(bg, 0);
                // trang trí ô: gà NPC động + đom đóm
                var D = top ? DECO.top : DECO.loop[(i + 1) % DECO.loop.length], th = top ? 1672 : 1222, y0 = i * this.hl;
                for (k = 0; k < D.npc.length; k++) {
                    var nk = D.npc[k], nn = { blue: 'npc_blue_lantern', pink: 'npc_pink_watering', green: 'npc_green_wheelbarrow', brown: 'npc_brown_basket' }[nk[0]];
                    var np = art('jl', nn, MAP.npcW[nk[0]]);
                    if (np.setAnchorPoint && !np._missing) np.setAnchorPoint(0.5, 0.03);
                    np.setPosition(nk[1] * KM, y0 + (th - nk[2]) * KM);
                    np._mk = 'jmap.npc_' + nk[0];
                    this.mapN.addChild(np, 3);
                    npcIdle(np, i * 2 + k);
                }
                for (k = 0; k < D.fly.length; k++) {
                    var ff = HBArt.spriteW('jl', 'fireflies', 120 + (k % 3) * 30);
                    ff.setPosition(D.fly[k][0] * KM, y0 + (th - D.fly[k][1]) * KM);
                    this.mapN.addChild(ff, 4);
                    twinkle(ff, i * 3 + k);
                }
            }
            // nút màn
            this.nodes = [];
            // nút "đang tới" có tay chỉ + bóng thoại = nút mở THẤP nhất chưa qua; bình thường chỉ có 1 nút 'current', nhưng cheat
            // "Open all Journey" (anh 26/11) mở hết -> mọi nút chưa qua đều 'current' -> chỉ nút này mang tay / bóng, nút khác vòng sáng
            this._focus = 0;
            for (i = 1; i <= this.N && !this._focus; i++) if (HBJMeta.status(P, i) === 'current') this._focus = i;
            for (i = 1; i <= this.N; i++) this.nodes[i] = this._node(i, P);
        },

        /** Một nút màn theo trạng thái (xong / đang tới / khoá). */
        _node: function (n, P) {
            var st = HBJMeta.status(P, n), p = this.pos[n], g = new cc.Node(), M2 = MAP, num, face;
            g.setPosition(p.x, p.y);
            g._sx = g._sy = 1;
            this.mapN.addChild(g, 10 + (st === 'current' ? 5 : 0));
            if (st === 'done') {
                face = art('jl', 'node_done', M2.done, 0, 0);
                face._mk = 'jmap.n' + n;
                g.addChild(face, 1);
                num = lbl(String(n), M2.doneCap, { edge: DONE_D, mk: 'jmap.n' + n + '/t' });
                HBArt.onFace(num, 'jl', 'node_done', face, 0, M2.doneNumUp * (face._sy || 1));
                g.addChild(num, 2);
                var sb = HBJMeta.starsOf(P, n), j;
                for (j = 0; j < 3; j++) {
                    var sn = art('jl', j < sb ? 'star_small_on' : 'star_small_off', M2.starW, M2.stars[j][0], -M2.stars[j][1]);
                    sn._mk = 'jmap.star';
                    g.addChild(sn, 3);
                }
            } else if (st === 'current') {
                var ring = art('jl', 'node_ring', M2.ring, 0, -18);
                g.addChild(ring, 0);
                var rk = ring._sx || 1;
                ring.runAction(cc.repeatForever(cc.sequence(cc.spawn(cc.scaleTo(0.6, rk * 1.08), cc.fadeTo(0.6, 150)).easing(cc.easeSineInOut()),
                    cc.spawn(cc.scaleTo(0.6, rk), cc.fadeTo(0.6, 255)).easing(cc.easeSineInOut()))));
                face = art('jl', 'node_current', M2.cur, 0, 0);
                face._mk = 'jmap.n' + n;
                g.addChild(face, 1);
                // số nâu cam viền nâu đậm trên mặt vàng (lấy mẫu mockup), không bóng
                num = lbl(String(n), M2.curCap, { color: CUR_C, edge: CUR_D, ow: M2.curOw, shadow: false, mk: 'jmap.n' + n + '/t' });
                HBArt.onFace(num, 'jl', 'node_current', face, 0, M2.curNumUp * (face._sy || 1));
                g.addChild(num, 2);
                // tay chỉ: ấn vào nút mãi (chỉ nút _focus)
                if (n === this._focus) {
                var hd = art('guide', 'hand_point', M2.hand[2], M2.hand[0], -M2.hand[1]);
                hd._mk = 'jmap.hand';
                g.addChild(hd, 4);
                hd.runAction(cc.repeatForever(cc.sequence(cc.moveBy(0.35, cc.p(-16, 12)).easing(cc.easeSineInOut()),
                    cc.scaleTo(0.08, (hd._sx || 1) * 0.92), cc.scaleTo(0.12, hd._sx || 1), cc.moveBy(0.45, cc.p(16, -12)).easing(cc.easeSineInOut()),
                    cc.delayTime(0.3))));
                g.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.7, 1.04).easing(cc.easeSineInOut()), cc.scaleTo(0.7, 1).easing(cc.easeSineInOut()))));
                if (!(this.J.tries[n] | 0)) this._bubble(n);
                }
            } else {
                face = art('jl', 'node_locked', M2.lock, 0, 0);
                face._mk = 'jmap.n' + n;
                g.addChild(face, 1);
                // số khắc nâu (font tiêu đề, không viền) dời lên nhường chỗ ổ khoá - như mockup (số + khoá thành một khối giữa mặt)
                num = lbl(String(n), M2.lockCap, { plain: true, font: HBArt.FONT_T(), color: LOCK_C });
                num.setPosition(0, -M2.lockTextDy);
                g.addChild(num, 2);
                var lk = art('ui', 'ic_lock_gold', M2.lockIcon[2], M2.lockIcon[0], -M2.lockIcon[1]);
                g.addChild(lk, 3);
            }
            return { g: g, st: st, n: n };
        },

        /** Bóng thoại "Tap here to start your adventure" cạnh nút đang tới (kit jl_bubble_tail_left, 9-slice) + 3 dòng teal. */
        _bubble: function (n) {
            var p = this.pos[n], B = MAP.bubble, host = new cc.Node(), side = 1, q = this.pos[n + 1];
            // bóng mặc định bên PHẢI-trên nút (mockup mj_map); nút KẾ nằm dưới bóng (TEST_MAY_V4 ⚪2: bóng che nút 2 tới khi xong
            // J1) -> lật sang trái (đuôi lật theo). Cả 2 bên đều che thì giữ bên phải.
            function bx(sg) { return Math.max(B[2] / 2 + 6, Math.min(1080 - B[2] / 2 - 6, p.x + sg * B[0])); }
            function covers(sg) { return !!q && Math.abs(q.x - bx(sg)) < B[2] / 2 + 100 && Math.abs(q.y - (p.y - B[1])) < B[3] / 2 + 90; }
            if (covers(1) && !covers(-1)) side = -1;
            host.setPosition(bx(side), p.y - B[1]);     // nút sát mép: bóng không tràn màn
            host._sx = host._sy = 1;
            this.mapN.addChild(host, 30);
            var it = HBArt.info('jl', 'bubble_tail_left'), ah = it && it.bbox ? it.bbox[3] - it.bbox[1] : 199;
            var bg = HBArt.atBox(HBArt.nineBox('jl', 'bubble_tail_left', B[2], B[3], 1.0, 60), 0, 0);
            bg._mk = 'jmap.bubble';
            host.addChild(bg, 0);
            var fc = HBArt.faceOff('jl', 'bubble_tail_left', bg), size = HBArt.capSize(MAP.bubbleCap, true);
            if (side < 0) { bg.setScaleX(-bg.getScaleX()); bg.setPositionX(-bg.getPositionX()); fc.x = -fc.x; }
            var o = { plain: true, color: TEAL, mk: 'jmap.bubble/t' };
            var ls = wrapLines(HBText.J.GUIDE_NODE, size, fc.w * 0.86, o), i;
            for (i = 0; i < ls.length; i++) {
                var l = HBArt.label(ls[i], size, o);
                l.setPosition(bg.getPositionX() + fc.x, bg.getPositionY() + fc.y + ((ls.length - 1) / 2 - i) * MAP.bubbleGap);
                host.addChild(l, 1);
            }
            HBFx.popIn(host, 0.6, 0.4);
            host.runAction(cc.sequence(cc.delayTime(1.2), cc.callFunc(function () { HBFx.bob(host, 8, 1.6, 0); })));
            this.bubbleN = host;
            return ah;
        },

        _buildHud: function () {
            var st = this.stage, HH = this.HH, u = this.u, self = this, P = HBSave.get(), M2 = MAP;
            function h(x, yd) { return cc.p(x < 540 ? x * u : 1080 - (1080 - x) * u, self.TY - yd * u); }
            function c(x, yd) { return cc.p(540 + (x - 540) * u, self.TY - yd * u); }
            var hud = new cc.Node();
            st.addChild(hud, 50);
            this.hud = hud;
            // thẻ giờ đợt (trái trên)
            // v8 (kit đợt 7): viên trống jl/timer_tag_blank đúng hộp mockup mj_map (291 x 83) + đồng hồ vàng rời, CỤM đồng hồ +
            // chữ giữa mặt viên (HBArt.clockPill; đồng hồ cao 0,65 x viên như mj_intro 70 / 116 - mockup bản đồ vẽ đồng hồ báo
            // thức to tràn viền, kit không có)
            var tp = h(M2.timer[0], M2.timer[1]);
            var tpl = HBArt.clockPill(hud, 'jl', tp.x, tp.y, M2.timer[2] * u, M2.timer[3] * u, HBJMeta.fmtLeft(HBJMeta.left(P)),
                { cap: M2.timerText[2] * u, clock: M2.timer[3] * 0.65 * u, lo: { edge: NAVY_D }, z: 1, mk: 'jmap.timer_tag' });
            this.timerL = tpl.lb;
            this.timerL.place = function () {};         // setText tự canh lại cụm
            HBFx.slideIn(tpl.bg, 0.1, -260, 0); HBFx.slideIn(tpl.clock, 0.1, -260, 0); HBFx.slideIn(this.timerL, 0.1, -260, 0);
            // nút X (về sảnh)
            var cp = h(M2.close[0], M2.close[1]), cl = art('jl', 'btn_close', M2.close[2] * u, cp.x, cp.y);
            hud.addChild(cl, 3);
            HBFx.popIn(cl, 0.15, 0.4);
            // on: true - HBUi.hitList bỏ nút thiếu cờ on (anh 24/11 "nút x gui chọn journey ko dùng đc")
            this.btns.push({ node: cl, x: cp.x, y: cp.y, w: M2.close[2] * u + 40, h: M2.close[2] * u + 40, on: true, cb: function () { self.onBack(); }, hud: 1 });
            // xe rương trên mây + quầng thở + thanh sao
            var wp = c(M2.wagon[0], M2.wagon[1]);
            var glow = HBArt.spriteW('ui', 'glow', M2.wagon[2] * u * 0.62);
            glow.setPosition(wp.x + 8 * u, wp.y + 40 * u);
            glow.setOpacity(170);
            hud.addChild(glow, 0);
            var gk = glow._sx || 1;
            glow.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(1.3, gk * 1.12).easing(cc.easeSineInOut()), cc.scaleTo(1.3, gk).easing(cc.easeSineInOut()))));
            var wg = art('jl', 'trail_wagon_chest', M2.wagon[2] * u, wp.x, wp.y);
            wg._mk = 'jmap.wagon';
            hud.addChild(wg, 1);
            HBFx.dropIn(wg, 0.15, 260);
            wg.runAction(cc.sequence(cc.delayTime(0.9), cc.callFunc(function () { HBFx.bob(wg, 7, 2.2, 0); })));
            this.wagon = wg;
            var kp = c(M2.counter[0], M2.counter[1]);
            var ct = HBArt.atBox(nineH('jl', 'star_counter', M2.counter[2] * u, M2.counter[3] * u, M2.counterCaps[0], M2.counterCaps[1]), kp.x, kp.y);
            ct._mk = 'jmap.star_counter';
            hud.addChild(ct, 2);
            var ch = HBJMeta.chest(P);
            this.counterL = lbl(ch.index >= 20 ? HBText.J.ALL_DONE : ch.progress + '/' + ch.target, M2.counterCap * u,
                                { edge: NAVY_D, mk: 'jmap.star_counter/t' });
            HBArt.onFace(this.counterL, 'jl', 'star_counter', ct);
            hud.addChild(this.counterL, 3);
            HBFx.popIn(ct, 0.4, 0.4); HBFx.popIn(this.counterL, 0.45, 0.4);
            HBAnim.sparkles(hud, [[wp.x - 230 * u, wp.y + 60 * u, 44 * u], [wp.x + 245 * u, wp.y + 80 * u, 38 * u], [wp.x - 40 * u, wp.y + 165 * u, 36 * u],
                                  [wp.x + 120 * u, wp.y + 150 * u, 30 * u]], 4);
            if (typeof HBCheat !== 'undefined' && HBCheat.journeyButton) HBCheat.journeyButton(this);
        },

        /** Cuộn sao cho nút n ở độ cao như mockup (nút 12 tại y 1259 / 1920 tính từ đỉnh). */
        _targetScroll: function (n) {
            var p = this.pos[Math.max(1, Math.min(this.N, n))], y = p ? p.y : 0;
            return Math.max(this.minScroll, Math.min(this.maxScroll, y - (this.HH - MAP.curAt * this.u)));
        },
        _applyScroll: function () {
            this.scroll = Math.max(this.minScroll, Math.min(this.maxScroll, this.scroll));
            this.mapN.setPositionY(-this.scroll);
        },

        /** Nút vừa mở (thắng nút trước): bung từ nhỏ + vòng sáng + hạt lấp lánh. */
        _unlockFx: function (n) {
            var nd = this.nodes[n], self = this;
            if (!nd) return;
            nd.g.setScale(0.2);
            nd.g.runAction(cc.sequence(cc.delayTime(0.9), HBFx.waitShow(nd.g), cc.scaleTo(0.4, 1.12).easing(cc.easeBackOut()), cc.scaleTo(0.15, 1),
                cc.callFunc(function () {
                    var p = self.pos[n];
                    HBFx.burst(self.mapN, p.x, p.y, { n: 14, names: ['sparkle', 'star_tiny'], r: 190, size: 50, z: 40 });
                    HBFx.ring(self.mapN, p.x, p.y, 320, 39);
                    HBSound.play('unlock');
                })));
        },

        update: function (dt) {
            if (this._autoTo !== undefined) {           // cuộn tự động tới nút mới (chạm tay thì thôi)
                if (this._autoDelay > 0) this._autoDelay -= dt;
                else {
                    this.scroll += (this._autoTo - this.scroll) * Math.min(1, dt * 3.5);
                    if (Math.abs(this._autoTo - this.scroll) < 1) { this.scroll = this._autoTo; this._autoTo = undefined; }
                    this._applyScroll();
                }
            }
            if (!this._drag && Math.abs(this.vel) > 5) {
                this.scroll += this.vel * dt;
                this.vel *= Math.pow(0.04, dt);
                if (this.scroll <= this.minScroll || this.scroll >= this.maxScroll) this.vel = 0;
                this._applyScroll();
            }
            this._tt = (this._tt || 0) + dt;
            if (this._tt >= 1) {
                this._tt = 0;
                var P = HBSave.get(), ms = HBJMeta.left(P), self = this;
                // hết đợt khi bản đồ đang mở: dựng lại bản đồ đợt mới (nút / sao reset, giới thiệu hiện lại) - test jtime C5
                if (P.jr.start !== this.J.start && !this._going) {
                    this._going = true;
                    HBSave.flush();
                    this.runAction(cc.callFunc(function () { self.scene.toJourney(); }));
                    return;
                }
                this.timerL.setText(HBJMeta.fmtLeft(ms));
                this.timerL.place();
            }
        },

        _touch: function (phase, loc) {
            var p = this.stage.convertToNodeSpace(loc), x = p.x, y = p.y;
            if (HBUi.route(this, phase, x, y)) return true;
            if (phase === 'began') {
                this._autoTo = undefined;
                this._drag = { y0: y, s0: this.scroll, x0: x, t: 0, moved: 0, ly: y, lt: Date.now() };
                this.vel = 0;
                var b = HBUi.hitList(this.btns, x, y);
                this._down = b;
                if (b) b.node.runAction(cc.scaleTo(0.06, (b.node._sx || 1) * 0.92, (b.node._sy || 1) * 0.92));
                return true;
            }
            var d = this._drag;
            if (!d) return true;
            if (phase === 'moved') {
                d.moved = Math.max(d.moved, Math.abs(y - d.y0) + Math.abs(x - d.x0));
                if (d.moved > 18 && !this._down) {
                    this.scroll = d.s0 - (y - d.y0);
                    this._applyScroll();
                    var now = Date.now(), dtm = Math.max(1, now - d.lt);
                    this.vel = -(y - d.ly) / dtm * 1000 * 0.8;
                    d.ly = y; d.lt = now;
                }
                return true;
            }
            this._drag = null;
            if (this._down) {
                var dn = this._down;
                this._down = null;
                dn.node.runAction(cc.scaleTo(0.12, dn.node._sx || 1, dn.node._sy || 1).easing(cc.easeBackOut()));
                if (HBUi.hitList([dn], x, y) === dn) { HBSound.play('button'); dn.cb(); }
                return true;
            }
            if (d.moved <= 18) { this.vel = 0; this._tapMap(x, y + this.scroll); }
            return true;
        },

        /** Chạm trên bản đồ (toạ độ map): nút đã qua / đang tới -> vào màn; nút khoá -> lắc. */
        _tapMap: function (x, y) {
            var best = null, bd = 1e9, i;
            for (i = 1; i <= this.N; i++) {
                var p = this.pos[i], dx = x - p.x, dy = y - p.y, dd = dx * dx + dy * dy * 1.6;
                if (dd < bd) { bd = dd; best = i; }
            }
            if (!best || bd > 140 * 140) return;
            var nd = this.nodes[best];
            if (nd.st === 'locked') {
                HBSound.play('button');
                nd.g.runAction(cc.sequence(cc.rotateTo(0.05, 6), cc.rotateTo(0.08, -6), cc.rotateTo(0.06, 0)));
                return;
            }
            HBSound.play('button');
            this.go(best);
        },

        /** Vào nút n (bàn Journey). */
        go: function (n) {
            if (this._going) return;
            this._going = true;
            var self = this, nd = this.nodes[n], P = HBSave.get();
            // bản đồ dựng ở đợt cũ, đợt vừa hết: không vào nút (có thể đang khoá ở đợt mới) -> dựng lại bản đồ - test jtime C8
            HBJMeta.ensure(P, HBSave.now());
            if (P.jr.start !== this.J.start) {
                HBSave.flush();
                this.runAction(cc.callFunc(function () { self.scene.toJourney(); }));
                return;
            }
            if (nd) HBFx.punch(nd.g, 1.15);
            this.runAction(cc.sequence(cc.delayTime(0.22), cc.callFunc(function () { self.scene.startJourney(n); })));
        },

        onBack: function () {
            if (HBUi.back(this)) return;
            this.scene.toLobby();
        }
    });

    // ================================================================ popup GIỚI THIỆU (mj_intro)
    /** Popup Lantern Trail lần đầu của đợt: khung sơn mài, biển tiêu đề + chữ kit, tranh, câu giới thiệu, Let's Go!, viên giờ. */
    function intro(owner, done) {
        var HH = owner.HH, I = INTRO, P = HBSave.get();
        var p = new HBUi.Pop(owner, 0, 0, { panel: false, closable: false, dim: 185, dimColor: [8, 8, 26] });
        p.fitTo(1920, 0);
        function Y(yd) { return 960 - yd; }
        function X(x) { return x - 540; }
        var pn = HBArt.atBox(HBArt.nineBox('jl', 'popup_panel', I.panel[2], I.panel[3], I.panel[4], 60), X(I.panel[0]), Y(I.panel[1]));
        pn._mk = 'jintro.panel';
        p.add(pn, undefined, undefined, 0);
        p.card = pn;
        var pic = artFit('jl', 'intro_picture', 2000, I.picture[2], X(I.picture[0]), Y(I.picture[1]));
        pic._mk = 'jintro.picture';
        p.add(pic, undefined, undefined, 2);
        // biển tiêu đề: kit đợt 6 biển VÀNG 2 chùm lá + chữ LANTERN / TRAIL 2 dòng (I.gold); thiếu ảnh -> biển navy 9-slice + chữ 1 dòng
        var gn = HBArt.has('jl', 'title_plaque_gold') ? 'title_plaque_gold' : 'title_plaque', pq;
        if (gn === 'title_plaque_gold') {
            var gi = HBArt.info('jl', gn), gq = gi.w / I.goldSrcW, gk = I.gold[2] / gq;          // gk = px hiển thị / px ảnh đóng gói
            pq = HBArt.spriteW('jl', gn, gi.w * gk);
            pq.setPosition(X(I.gold[0]) - (I.goldBody[0] * gq - gi.w / 2) * gk, Y(I.gold[1]) + (I.goldBody[1] * gq - gi.h / 2) * gk);
        } else pq = HBArt.atBox(HBArt.nineBox('jl', gn, I.plaque[2], I.plaque[3], I.plaque[4], 60), X(I.plaque[0]), Y(I.plaque[1]));
        pq._mk = 'jintro.plaque';
        p.add(pq, undefined, undefined, 5);
        var two = gn === 'title_plaque_gold' && HBArt.has('jl', 'title_lantern_trail_2line'), tn = two ? 'title_lantern_trail_2line' : 'title_lantern_trail';
        var pf = HBArt.faceOff('jl', gn, pq), ti = HBArt.info('jl', tn);
        if (ti) {
            var tb = ti.bbox || [0, 0, ti.w, ti.h], kk = two ? I.title2 / (tb[2] - tb[0]) : Math.min(pf.w * I.title / (tb[2] - tb[0]), pf.h * 0.8 / (tb[3] - tb[1]));
            var tt = art('jl', tn, (tb[2] - tb[0]) * kk, pq.getPositionX() + pf.x, pq.getPositionY() + pf.y);
            tt._mk = 'jintro.plaque/t';
            p.add(tt, undefined, undefined, 6);
        }
        // ô chữ kem + câu giới thiệu (teal, 3 dòng như mockup) giữa MẶT ô
        var tbx = HBArt.atBox(HBArt.nineBox('lobby', 'tag_wide', I.textBox[2], I.textBox[3], I.textBox[4], 60), X(I.textBox[0]), Y(I.textBox[1]));
        tbx._mk = 'jintro.text_box';
        p.add(tbx, undefined, undefined, 3);
        var tf = HBArt.faceOff('lobby', 'tag_wide', tbx), size = HBArt.capSize(I.textCap, true), o = { plain: true, color: TEAL, mk: 'jintro.text_box/t' };
        var ls = wrapLines(HBText.J.WELCOME, size, I.textW, o), i, txt = new cc.Node();
        for (i = 0; i < ls.length; i++) {
            var l = HBArt.label(ls[i], size, o);
            l.setPosition(tbx.getPositionX() + tf.x, tbx.getPositionY() + tf.y + ((ls.length - 1) / 2 - i) * I.textGap);
            txt.addChild(l, 0);
        }
        p.add(txt, 0, 0, 4);
        // nút Let's Go!
        var go = pillBtn(p.box, 'green', [X(I.go[0]), Y(I.go[1]), I.go[2], I.go[3]], HBText.J.GO, I.goCap, 'jintro.btn_go');
        // viên giờ dưới khung (v8, kit đợt 7): viên trống đúng hộp mockup mj_intro (vành vàng 349..718 x 1777..1893 = 369 x 116)
        // + đồng hồ vàng rời (vòng sáng mockup 432..503 -> cao 72), chữ hoa 54,5 như mockup ("7d" 1805..1858), khe 35; CỤM
        // đồng hồ + chữ giữa mặt viên
        HBArt.clockPill(p.box, 'jl', X(I.timer[0]), Y(I.timer[1]), I.timer[2], I.timer[3], HBJMeta.fmtLeft(HBJMeta.left(P)),
            { cap: I.timerText[2], clock: 72, gap: 35, lo: { edge: NAVY_D }, z: 3, mk: 'jintro.timer' });
        var b = { node: go, x: go.getPositionX(), y: go.getPositionY(), w: I.go[2], h: I.go[3], on: true, sound: 'button',
                  cb: function () {
                      b.on = false;
                      HBJMeta.seeIntro(HBSave.get());
                      HBSave.flush();
                      p.closeFx(done);
                  } };
        p.buttons.push(b);
        p.onBack = b.cb;
        p.open();
        sparkleAround(p.box, X(I.picture[0]), Y(I.picture[1]) + 120, 420, 7, 8);
        HBAnim.popIn(pic, 0.15);
        pic.runAction(cc.sequence(cc.delayTime(0.9), cc.callFunc(function () { HBFx.bob(pic, 6, 2.4, 0); })));
        go.runAction(cc.sequence(cc.delayTime(0.8), cc.callFunc(function () { HBFx.breathe(go, 0.04, 1.3); })));
        return p;
    }

    // ================================================================ CHALLENGE COMPLETE (mj_complete)
    /** Nền đêm Journey phủ cả màn (jbg/bg_game, cover) dưới popup. */
    function nightBg(p, HH) {
        var it = HBArt.info('jbg', HH / 1080 > 1.9 && HBArt.has('jbg', 'bg_game_tall') ? 'bg_game_tall' : 'bg_game');
        if (!it) return;
        var nm = HH / 1080 > 1.9 && HBArt.has('jbg', 'bg_game_tall') ? 'bg_game_tall' : 'bg_game';
        var bg = HBArt.sprite('jbg', nm), k = Math.max(1080 / it.w, HH / it.h);
        bg.setScale(k);
        bg.setPosition(540, HH / 2);
        p.layer.addChild(bg, -1);
        var dim = new cc.LayerColor(cc.color(10, 8, 30, 110), 1084, HH + 4);
        dim.setPosition(-2, -2);
        p.layer.addChild(dim, -1);
    }
    function icoOf(id) {
        var k = HBJMeta.ITEM[id];
        if (k === 'coin') return ['ui', 'coin'];
        if (k === 'paper') return ['jl', 'reward_scroll'];
        return ['ui', 'ic_' + k];
    }

    /**
     * Trang Challenge Complete: sao lần lượt (sáng theo kết quả, nảy + lấp lánh), gà đập tay trên mây, vật nhặt được (sự kiện /
     * vịt), thanh rương (đầy thì mở rương - popup rương), câu khen "You beat X%", nút LEVEL N+1. Back = bản đồ.
     */
    function complete(board, res) {
        var HH = board.HH, D = DONE, P = HBSave.get();
        var p = new HBUi.Pop(board, 0, 0, { panel: false, closable: false, dim: 0 });
        p.fitTo(1920, 0);
        p._lo = 960 - D.next[1] - D.next[3] / 2 - 4;   // nút LEVEL N+1 dựng sau open: đáy trên dải banner (Pop.clearBanner)
        nightBg(p, HH);
        function Y(yd) { return 960 - yd; }
        function X(x) { return x - 540; }
        var gar = art('jl', 'garland', D.garland[2], X(D.garland[0]), Y(D.garland[1]));
        p.add(gar, undefined, undefined, 1);
        var pn = HBArt.atBox(HBArt.nineBox('jl', 'popup_panel', D.panel[2], D.panel[3], D.panel[4], 60), X(D.panel[0]), Y(D.panel[1]));
        pn._mk = 'jcomplete.panel';
        p.add(pn, undefined, undefined, 0);
        p.card = pn;
        var tt = art('jl', 'title_challenge_complete', D.title[2], X(D.title[0]), Y(D.title[1]));
        tt._mk = 'jcomplete.title';
        p.add(tt, undefined, undefined, 6);
        if (HBArt.has('jl', 'title_ribbon')) {
            // ruy băng đỏ viền vàng + 2 bông lá (kit đợt 6): tâm MẶT ruy băng (dải đỏ giữa) = tâm chữ tiêu đề
            var rb = art('jl', 'title_ribbon', D.ribbon, 0, 0), rf = HBArt.faceOff('jl', 'title_ribbon', rb);
            rb.setPosition(X(D.title[0]) - rf.x, Y(D.title[1]) - rf.y);
            rb._mk = 'jcomplete.ribbon';
            p.add(rb, undefined, undefined, 5);
        }
        // tia sáng sau 3 sao + sao (tắt = star_off), sáng nảy lần lượt
        var fxl = new cc.Node();
        fxl._noStagger = true;
        p.add(fxl, 0, 0, 2);
        burst(fxl, 'jl', 'light_burst', D.burst[2], X(D.burst[0]), Y(D.burst[1]), 0, 130, 16);
        var stars = [], i;
        for (i = 0; i < 3; i++) {
            var S = D.stars[i], on = i < res.stars;
            var off = art('jl', 'star_off', S[2], X(S[0]), Y(S[1]));
            off._noStagger = true;
            p.add(off, undefined, undefined, 3);
            if (on) {
                var sn = art('jl', 'star_on', S[2], X(S[0]), Y(S[1]));
                sn._mk = 'jcomplete.star' + i;
                sn._noStagger = true;
                p.add(sn, undefined, undefined, 4);
                stars.push(sn);
                (function (sn, k, x, y) {
                    var sx = sn._sx;
                    sn.setScale(sx * 2.2);
                    sn.setOpacity(0);
                    sn.runAction(cc.sequence(cc.delayTime(0.55 + k * 0.32), cc.spawn(cc.fadeIn(0.12), cc.scaleTo(0.28, sx).easing(cc.easeBackOut())),
                        cc.callFunc(function () { HBSound.play('star'); HBFx.burst(p.box, x, y, { n: 8, names: ['sparkle'], r: 150, size: 44, z: 9 }); })));
                })(sn, i, X(S[0]), Y(S[1]));
            }
        }
        // gà đập tay trên mây
        var hi = art('jl', 'hi5_cloud', D.hi5[2], X(D.hi5[0]), Y(D.hi5[1]));
        hi._mk = 'jcomplete.hi5';
        p.add(hi, undefined, undefined, 3);
        HBAnim.sparkles(fxl, [[X(150), Y(700), 46], [X(930), Y(690), 40], [X(110), Y(1020), 34], [X(960), Y(1000), 40],
                              [X(220), Y(380), 36], [X(880), Y(400), 42]], 3);
        // vật nhặt trong màn (sự kiện / vịt): viên kem + icon + "xN"
        var got = [];
        if (res.items > 0) got.push(['item', res.items]);
        if (res.ducks > 0) got.push(['duck', res.ducks]);
        for (i = 0; i < got.length; i++) {
            var pc = got.length === 1 ? [537, D.pills[0][1], D.pills[0][2], D.pills[0][3]] : D.pills[i];
            var pL = pc[0] - pc[2] / 2, pR = pc[0] + pc[2] / 2;
            var pl = HBArt.atBox(HBArt.nineBox('ui', 'pill_reward', pc[2], pc[3], pc[3] / 146, 60), X(pc[0]), Y(pc[1]));
            pl._mk = 'jcomplete.pill' + i;
            p.add(pl, undefined, undefined, 4);
            var ic;
            if (got[i][0] === 'duck' && HBArt.animMeta('duck')) {
                ic = HBArt.actor('duck', 'stand', 1);
                var db = HBArt.bboxOff(ic), dk = ic._sx * Math.min(D.duckIcon[2] / Math.max(1, db.w), D.duckIcon[2] * 0.92 / Math.max(1, db.h));
                ic._sx = ic._sy = dk; ic.setScale(dk);
                HBArt.atBBox(ic, X(pL + D.duckIcon[0]), Y(pc[1] + D.duckIcon[1]));
            } else {
                var et = typeof HBMeta !== 'undefined' && HBMeta.eventTheme ? HBMeta.eventTheme(P) : 'corn';
                var en = et === 'corn' ? 'corn_cob_big' : et + '_big';
                ic = art('event', HBArt.has('event', en) ? en : 'corn_cob_big', D.pillIcon[2], X(pL + D.pillIcon[0]), Y(pc[1] + D.pillIcon[1]));
            }
            p.add(ic, undefined, undefined, 5);
            var gl = lbl('x' + got[i][1], D.pillText[2], plain(TEAL));
            gl._mk = 'jcomplete.pill' + i + '/x';
            p.add(gl, X(pR - D.pillText[0]), Y(pc[1] + D.pillText[1]), 6);
        }
        // thanh rương: xu sao trái, rãnh + ruột xanh lớn dần, "a/b", rương phải
        var cb = res.chestBefore, ca = res.chest, opened = res.chestsOpened || [];
        // kit đợt 6 (U): rãnh nâu tối viền vàng mảnh jl/chest_track + ruột xanh béo jl/chest_fill vừa khít MẶT rãnh; thiếu -> thanh thường
        var jt = HBArt.has('jl', 'chest_track') && HBArt.has('jl', 'chest_fill'), tg0 = jt ? 'jl' : 'ui', tn0 = jt ? 'chest_track' : 'bar_track';
        var tr = HBArt.atBox(HBArt.nineBox(tg0, tn0, D.track[2], D.track[3], jt ? D.trackJ : D.track[4], 60), X(D.track[0]), Y(D.track[1]));
        tr._mk = 'jcomplete.bar_track';
        p.add(tr, undefined, undefined, 4);
        var tf = HBArt.faceOff(tg0, tn0, tr), fw = jt ? tf.w : tf.w - 6, fh = jt ? tf.h : tf.h - 8;
        var fg = jt ? 'jl' : 'ui', fn0 = jt ? 'chest_fill' : 'bar_fill', fi = HBArt.info(fg, fn0), fb = (fi && fi.bbox) || [0, 0, 1, 1];
        var fill = HBArt.nineBox(fg, fn0, fw, fh, fh / Math.max(1, fb[3] - fb[1]), 50);
        var grow = new cc.Node();
        grow.setPosition(tr.getPositionX() + tf.x - fw / 2, tr.getPositionY() + tf.y);
        HBArt.atBox(fill, fw / 2, 0);
        grow.addChild(fill, 0);
        grow._noStagger = true;
        p.add(grow, undefined, undefined, 5);
        var f0 = cb.target > 0 ? cb.progress / cb.target : 0, f1 = opened.length ? 1 : (ca.target > 0 ? ca.progress / ca.target : 0);
        grow.setScaleX(Math.max(0.04, f0));
        var bl = lbl(cb.progress + '/' + cb.target, D.trackCap, { edge: BAR_D, mk: 'jcomplete.bar_track/t' });
        HBArt.onFace(bl, tg0, tn0, tr);
        p.add(bl, undefined, undefined, 6);
        var coin = art('ui', 'coin', D.coin[2], X(D.coin[0]), Y(D.coin[1]));
        p.add(coin, undefined, undefined, 7);
        var chest = art('ui', 'chest', D.chest[2], X(D.chest[0]), Y(D.chest[1]));
        p.add(chest, undefined, undefined, 7);
        // câu khen 2 dòng (số % xanh) giữa MẶT ô kem
        var eb = HBArt.atBox(HBArt.nineBox('lobby', 'tag_wide', D.enc[2], D.enc[3], D.enc[4], 60), X(D.enc[0]), Y(D.enc[1]));
        eb._mk = 'jcomplete.enc_box';
        p.add(eb, undefined, undefined, 4);
        var ef = HBArt.faceOff('lobby', 'tag_wide', eb), E = HBText.J.ENC[res.encourage.key] || HBText.J.ENC.journey_encourage_6;
        var ex = eb.getPositionX() + ef.x, ey = eb.getPositionY() + ef.y, esz = HBArt.capSize(D.encCap, true);
        var eo = { plain: true, color: TEAL, mk: 'jcomplete.enc_box/t', w: D.encW };
        var enc = new cc.Node();
        if (enc.setCascadeOpacityEnabled) enc.setCascadeOpacityEnabled(true);
        var l1 = HBArt.label(E[0], esz, eo);
        l1.setPosition(ex, ey - D.encDy[0]);
        enc.addChild(l1, 0);
        // dòng 2 = 3 nhãn nối nhau (số % xanh): đo cả dòng bằng MỘT nhãn (bề ngang + dời tâm mực), rồi đặt 3 nhãn neo trái
        // nối bước chữ -> tâm MỰC cả dòng vào tâm mặt ô như dòng 1
        var pct = res.encourage.pct + '%', tail = String(E[2]).replace(/^%/, ''), full = HBArt.label(E[1] + pct + tail, esz, { plain: true });
        var fw = full.textW(), k2 = fw > D.encW ? D.encW / fw : 1, mdx = 0, fc2 = full.getChildren(), q;
        for (q = 0; q < fc2.length; q++) if (fc2[q]._main) mdx = fc2[q].getPositionX();
        // dấu cách ĐẦU / CUỐI mỗi đoạn cộng bằng bề ngang 1 dấu cách đo riêng ('H H' - 'HH'): nhãn TTF trên JSB không tính dấu cách
        // cuối vào getContentSize -> "You beat99.9%" (TEST_MAY_V4 #3); harness node tính cả nên không thấy
        var spW = HBArt.label('H H', esz, { plain: true }).textW() - HBArt.label('HH', esz, { plain: true }).textW();
        var line2 = new cc.Node(), xL = -fw / 2 + mdx, parts = [[E[1], TEAL], [pct, PCT], [tail, TEAL]];
        for (q = 0; q < parts.length; q++) {
            var raw = String(parts[q][0]), body = raw.replace(/^ +| +$/g, ''), lead = raw.length - raw.replace(/^ +/, '').length;
            var trail = raw.length - raw.replace(/ +$/, '').length;
            xL += lead * spW;
            if (body) {
                var lp = HBArt.label(body, esz, { plain: true, color: parts[q][1], ax: 0, mk: 'jcomplete.enc_box/t' });
                lp.setPosition(xL, 0);
                line2.addChild(lp, 0);
                xL += lp.textW();
            }
            xL += trail * spW;
        }
        line2.setScale(k2);
        line2.setPosition(ex, ey - D.encDy[1]);
        enc.addChild(line2, 0);
        p.add(enc, 0, 0, 5);
        p.open();
        HBSound.play('win');
        HBFx.confetti(p.layer, 1080, HH, 36, 3);
        HBAnim.popIn(hi, 0.2);
        var hk = hi._sx || 1, hx = X(D.hi5[0] + 8), hy = Y(D.hi5[1] - 120);
        hi.runAction(cc.repeatForever(cc.sequence(cc.delayTime(2.4), cc.scaleTo(0.1, hk * 1.06, hk * 0.94), cc.scaleTo(0.18, hk).easing(cc.easeBackOut()),
            cc.callFunc(function () { HBFx.burst(p.box, hx, hy, { n: 6, names: ['sparkle'], r: 110, size: 38, z: 9 }); }))));
        hi.runAction(cc.sequence(cc.delayTime(0.9), cc.callFunc(function () { HBFx.bob(hi, 7, 1.8, 0); })));
        // thanh lớn dần + đếm; rương đầy -> lắc rương -> popup rương (lần lượt) -> thanh sang mốc kế
        var api = { pop: p, next: null };
        function setBar(prog, tgt, f, d, after) {
            grow.runAction(cc.sequence(cc.delayTime(d), cc.scaleTo(0.45, Math.max(0.04, f), 1).easing(cc.easeSineOut()),
                cc.callFunc(function () { bl.setText(prog + '/' + tgt); HBFx.punch(bl, 1.15); if (after) after(); })));
        }
        var nextBtn = null;
        function ready() {
            var nx = res.next, str = nx ? HBText.LEVEL + ' ' + nx : HBText.J.MAP;
            nextBtn = pillBtn(p.box, 'green', [X(D.next[0]), Y(D.next[1]), D.next[2], D.next[3]], str, D.nextCap, 'jcomplete.btn_next');
            HBFx.popIn(nextBtn, 0, 0.4, 1);
            nextBtn.runAction(cc.sequence(cc.delayTime(0.5), cc.callFunc(function () { HBFx.breathe(nextBtn, 0.04, 1.3); })));
            var b = { node: nextBtn, x: nextBtn.getPositionX(), y: nextBtn.getPositionY(), w: D.next[2], h: D.next[3], on: true, sound: 'button',
                      cb: function () {
                          b.on = false;
                          p.closeFx(function () { if (nx) board.scene.startJourney(nx); else board.scene.toJourney(); });
                      } };
            p.buttons.push(b);
            api.next = b;
        }
        p.onBack = function () { if (api.next && !api.next.on) return; p.closeFx(function () { board.scene.toJourney(); }); };
        if (opened.length) {
            setBar(cb.target, cb.target, 1, 1.4, function () {
                chest.runAction(cc.sequence(cc.rotateTo(0.08, 9), cc.rotateTo(0.08, -9), cc.rotateTo(0.08, 7), cc.rotateTo(0.08, 0)));
                var k = 0;
                (function one() {
                    if (k >= opened.length) {
                        grow.setScaleX(0.04);
                        setBar(ca.progress, ca.target, ca.target ? ca.progress / ca.target : 0, 0.1, ready);
                        return;
                    }
                    var o = opened[k++];
                    board.runAction(cc.sequence(cc.delayTime(0.4), cc.callFunc(function () { chestPop(board, o.rewards, one); })));
                })();
            });
        } else setBar(ca.progress, ca.target, f1, 1.4, ready);
        HBAnim.sparkles(fxl, [[X(300), Y(1250), 30], [X(800), Y(1200), 36]], 4);
        return api;
    }

    // ================================================================ MỞ RƯƠNG (mj_chest)
    /**
     * Rương mở: nền đêm, 2 (1-3) phần thưởng trên quầng sáng, rương mở + tia sáng xoay + bung hạt, viên "x60" + nút cam Extra
     * Bonus (QC thưởng nhân đôi XU) + nút xanh Claim. Thưởng đã cộng ở HBJMeta.onWin; Extra Bonus cộng thêm xu (chestBonus).
     */
    function chestPop(owner, rewards, next) {
        var HH = owner.HH, C = chestLayout(), P = HBSave.get(), list = rewards || [], i, coinN = 0;
        for (i = 0; i < list.length; i++) if (HBJMeta.ITEM[list[i][0]] === 'coin') coinN += list[i][1];
        var p = new HBUi.Pop(owner, 0, 0, { panel: false, closable: false, dim: 0 });
        p.fitTo(1920, 0);
        // anh 24/11 "gui này mọi thứ to quá, làm lại cho giống bên bản thường": cả khối (rương, vòng thưởng, viên x60, 2 nút) thu
        // CHEST.k quanh tâm màn -> rương ~480 px như rương mở bản thường (460), nút cỡ nút popup thường; nền đêm giữ phủ cả màn
        p.fit *= C.k;
        p.box.setScale(p.fit);
        p._lo = 960 - C.claim[1] - C.claim[3] / 2 - 4;  // nút Claim: đáy trên dải banner (Pop.clearBanner)
        nightBg(p, HH);
        function Y(yd) { return 960 - yd; }
        function X(x) { return x - 540; }
        var fxl = new cc.Node();
        fxl._noStagger = true;
        p.add(fxl, 0, 0, 1);
        burst(fxl, 'jl', 'light_burst', C.burst[2], X(C.burst[0]), Y(C.burst[1]), 0, 170, C.burstT);
        if (HBArt.has('fx', 'rays')) burst(fxl, 'fx', 'rays', C.burst[2] * 1.5, X(C.burst[0]), Y(C.burst[1]), 0, 120, 24);
        var ch = artFit('jl', 'chest_open', 2000, C.chest[2], X(C.chest[0]), Y(C.chest[1]));
        ch._mk = 'jchest.chest';
        p.add(ch, undefined, undefined, 3);
        // phần thưởng: 2 món như mockup; 1 / 3 món dàn đều
        var xs = list.length === 2 ? [C.items[0][0], C.items[1][0]] : (list.length === 1 ? [540] : [220, 540, 860]);
        var labels = [];
        for (i = 0; i < list.length && i < 3; i++) {
            var io = icoOf(list[i][0]), cx = X(xs[i]), cy = Y(C.items[0][1]);
            var gl = HBArt.spriteW('ui', 'glow', C.glow);
            gl.setPosition(cx, cy);
            gl.setOpacity(190);
            gl._noStagger = true;
            p.add(gl, undefined, undefined, 1);
            var gk = gl._sx || 1;
            gl.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(1.2, gk * 1.1).easing(cc.easeSineInOut()), cc.scaleTo(1.2, gk).easing(cc.easeSineInOut()))));
            if (HBArt.has('jl', 'reward_ring')) {
                // vòng tròn tím viền vàng (kit đợt 6) ôm món thưởng; quầng sáng thở phía sau
                var rg = art('jl', 'reward_ring', C.ring[1], cx + C.ring[2], Y(C.ring[0]));
                rg._mk = 'jchest.ring' + i;
                p.add(rg, undefined, undefined, 2);
            }
            var scr = io[1] === 'reward_scroll' && HBArt.has('jl', 'reward_scroll');      // cuộn thư nằm ngang (kit đợt 6)
            var ic = scr ? artFit(io[0], io[1], C.scroll[1], C.scroll[2], cx, Y(C.scroll[0]))
                         : artFit(io[0], io[1], C.itemBox[0], C.itemBox[1] * (io[0] === 'jl' ? 0.87 : 1), cx, cy);
            ic._mk = 'jchest.item' + i;
            p.add(ic, undefined, undefined, 4);
            var lb = lbl('x' + list[i][1], C.itemText[1], { edge: NAVY_D, mk: 'jchest.item' + i + '/x' });
            p.add(lb, cx + (C.itemDx[HBJMeta.ITEM[list[i][0]]] || 5), Y(C.itemText[0]), 5);
            labels.push({ lb: lb, k: HBJMeta.ITEM[list[i][0]], n: list[i][1], ic: ic });
        }
        // viên "x60" (+ booster của rương "+ shrinker x1", gốc ảnh 116) + nút Extra Bonus (chỉ khi rương có xu)
        var bonusOn = coinN > 0, pill = null, pl = null, bk = null, bn = 0;
        for (i = 0; i < list.length; i++) {
            var ik = HBJMeta.ITEM[list[i][0]];
            if (ik && ik !== 'coin' && ik !== 'paper' && !bk) { bk = ik; bn = list[i][1] | 0; }
        }
        if (bonusOn) {
            // có booster: viên rộng thêm C.pillBo[0] (icon booster + "xN" bên phải chữ xu)
            var pw = C.pill[2] + (bk ? C.pillBo[0] : 0), pdx = bk ? -C.pillBo[0] / 2 : 0;    // viên giãn đều 2 bên, nội dung dời trái
            pill = HBArt.atBox(HBArt.nineBox('jl', 'counter_pill', pw, C.pill[3], C.pill[4], 60), X(C.pill[0]), Y(C.pill[1]));
            pill._mk = 'jchest.bonus_pill';
            p.add(pill, undefined, undefined, 8);       // viên đè lên mép trên nút Extra Bonus như mockup
            var pc = art('ui', 'coin', C.pillCoin[2], X(C.pillCoin[0] + pdx), Y(C.pillCoin[1]));
            p.add(pc, undefined, undefined, 9);
            pl = lbl('x' + coinN, C.pillText[2], { edge: NAVY_D, mk: 'jchest.bonus_pill/x' });
            p.add(pl, X(C.pillText[0] + pdx), Y(C.pillText[1]), 9);
            if (bk) {
                var bi = art('ui', 'ic_' + bk, C.pillBo[1], X(C.pillText[0] + pdx + C.pillBo[2]), Y(C.pillCoin[1]));
                p.add(bi, undefined, undefined, 9);
                var bl2 = lbl('x' + bn, C.pillText[2], { edge: NAVY_D });
                p.add(bl2, X(C.pillText[0] + pdx + C.pillBo[3]), Y(C.pillText[1]), 9);
            }
        }
        var claimed = false;
        function finish() {
            if (claimed) return;
            claimed = true;
            p.closeFx(function () { HBSound.play('coin'); if (next) next(); });
        }
        if (bonusOn) {
            var vw = HBArt.has('popup', 'icon_video_white') ? C.videoW : C.video;
            var ex = pillBtn(p.box, 'orange', [X(C.extra[0]), Y(C.extra[1]), C.extra[2], C.extra[3]], HBText.J.EXTRA, C.extraCap, 'jchest.btn_extra', vw);
            var eb = { node: ex, x: ex.getPositionX(), y: ex.getPositionY(), w: C.extra[2], h: C.extra[3], on: true, sound: 'button',
                       cb: function () {
                           eb.on = false;
                           HBAds.rewarded('jr_chest', function (ok) {
                               if (!ok) { eb.on = true; return; }
                               HBJMeta.chestBonus(HBSave.get(), list);
                               HBSave.flush();
                               var j;
                               for (j = 0; j < labels.length; j++) {
                                   if (labels[j].k === 'paper') continue;              // cuộn giấy không nhân (gốc ảnh 97)
                                   HBFx.countUp(labels[j].lb, labels[j].n, labels[j].n * 2, 0.5, function (v) { return 'x' + v; }, 0);
                                   HBFx.punch(labels[j].ic, 1.2);
                               }
                               if (pl) HBFx.countUp(pl, coinN, coinN * 2, 0.5, function (v) { return 'x' + v; }, 0);
                               ex.setVisible(false);
                               var c0 = p.toStage(X(C.items[0][0]), Y(C.items[0][1]));
                               HBFx.flyCoins(owner.stage, c0.x, c0.y, 540, (owner.TY || owner.HH) - 80, 8, function () { HBSound.play('coin'); }, null, 1200);
                               p.layer.runAction(cc.sequence(cc.delayTime(1.3), cc.callFunc(finish)));
                           });
                       } };
            p.buttons.push(eb);
            ex.runAction(cc.sequence(cc.delayTime(0.7), cc.callFunc(function () { HBFx.breathe(ex, 0.04, 1.2); })));
        }
        var cl = pillBtn(p.box, 'green', [X(C.claim[0]), Y(C.claim[1]), C.claim[2], C.claim[3]], HBText.J.CLAIM, C.claimCap, 'jchest.btn_claim');
        var cbn = { node: cl, x: cl.getPositionX(), y: cl.getPositionY(), w: C.claim[2], h: C.claim[3], on: true, sound: 'button', cb: finish };
        p.buttons.push(cbn);
        p.onBack = finish;
        p.open();
        HBSound.play('chest');
        HBFx.punch(ch, 1.18);
        p.layer.runAction(cc.sequence(cc.delayTime(0.25), cc.callFunc(function () {
            HBFx.burst(p.box, X(C.chest[0]), Y(C.chest[1]) + 120, { n: 18, names: ['sparkle', 'star_tiny'], r: 460, size: 58, z: 8 });
        })));
        sparkleAround(p.box, X(C.chest[0]), Y(C.chest[1]) + 160, 380, 8, 8);
        return p;
    }

    // ================================================================ hợp đồng với bàn
    /** Bàn Journey thắng: info {jn, secs, stars?, items, ducks}. */
    function won(board, info) {
        var P = HBSave.get(), n = info.jn | 0;
        var res = HBJMeta.onWin(P, n, +info.secs || 0, info.items | 0, info.ducks | 0, HBSave.now(), undefined,
                                { eaten: info.eaten | 0, pinata: info.pinata | 0 });
        if (info.stars !== undefined && (info.stars | 0) !== res.stars) cc.log('HBJUi: sao ban ' + info.stars + ' khac HBJMeta ' + res.stars);
        HBSave.flush();
        cc.log('HBJWIN node ' + n + ' secs ' + Math.round(+info.secs || 0) + ' stars ' + res.stars + ' chest ' + res.chest.progress + '/' + res.chest.target +
               ' opened ' + res.chestsOpened.length);
        if (board._log) board._log.push('jwin:' + n);
        board._jres = res;
        if (res.newNode && res.next) _fresh = res.next;
        // trước Challenge Complete (QA_LUONG_1_30 #2 #3, gốc ảnh 109 / 115 và 111 -> 112): heo đất chạm mốc, rồi "Collection
        // Reward" mỗi mốc sự kiện vừa qua (Claim + Extra Bonus) - cùng popup với màn chính (HBPopMeta)
        // + chuỗi ngày / cứu chuỗi (QA_31_450 #5, gốc hiện chuỗi trước bảng kết) + Pinata Party (gốc: ngay trước ShowComplete)
        var pre = [], i;
        if (typeof HBPopMeta !== 'undefined') {
            if (res.piggy && res.piggy.show && HBPopMeta.piggy) {
                pre.push({ t: 'piggy', before: res.piggy.before, after: res.piggy.after, crossed: res.piggy.crossed });
            }
            if (res.rescue && HBPopMeta.streakRescue) pre.push({ t: 'rescue', cur: res.rescue.cur });
            else if (res.streak) pre.push({ t: 'streak', cur: res.streak.cur, reward: res.streak.reward, start: res.streak.start });
            for (i = 0; res.event && i < res.event.length && HBPopMeta.collect; i++) {
                var e = res.event[i];
                pre.push({ t: 'event', reward: e.reward, grand: e.grand, endless: e.endless, stage: e.stage });
            }
        }
        if (res.pinata > 0 && typeof HBElem !== 'undefined') pre.push({ t: 'pinata', n: res.pinata });
        board._jPre = pre.map(function (s) { return s.t; });
        if (!pre.length) return complete(board, res);
        var api = { pop: null, next: null };
        HBFlow.run(pre, {
            piggy: function (s, next) { HBPopMeta.piggy(board, s, next); },
            streak: function (s, next) { HBPopups.streak(board, s, next); },
            rescue: function (s, next) { HBPopMeta.streakRescue(board, s, next, true); },
            event: function (s, next) { HBPopMeta.collect(board, s, next); },
            pinata: function (s, next) { HBElem.party(board, s, next); }
        }, function () {
            var a = complete(board, res);
            api.pop = a.pop;
            board._jApi = a;
        }, board._log);
        return api;
    }

    // ================================================================ móc sảnh
    /**
     * Sảnh (HBLobby._build gọi khi có HBJUi): Journey đã mở (P.level >= 28) -> nút PLAY còn 80 % bề ngang (giữ mép trái), nút
     * JOURNEY cùng hàng bên phải (kit lobby/btn_journey nếu có trong art.json, chưa có -> viên sơn mài jl/counter_pill + chữ) + thẻ
     * giờ đợt góc trên phải nút. Bấm -> bản đồ (popup giới thiệu tự hiện lần đầu của đợt).
     */
    /**
     * Nút JOURNEY ở sảnh (mockup v3 kit/mock916/m_lobby_v3.png, anh 24/11: "cân đối lại để play và journey trên dưới ... tag thời
     * gian journey liên kết button journey như game gốc"): nút xanh to cùng cỡ PLAY nằm DƯỚI PLAY (HBLobby chọn bố cục L.pj khi
     * Journey mở), nút trơn 3-slice ngang (lobby3/btn_journey_big) + đèn lồng rời đầu phải (lobby3/journey_lantern, L.jLantern), thẻ giờ cam (lobby3/timer_tag_red,
     * đồng hồ nướng trái) đè giữa đáy nút. Số đo trong HBLobby.L: journey / jText / jTag / jTagText (hộp alpha + tâm chữ hoa).
     */
    function lobbyHook(lb) {
        var P = HBSave.get();
        if (!HBJMeta.open(P) || lb._jBtn || !lb.L.journey) return;
        HBJMeta.ensure(P, HBSave.now());
        HBSave.flush();
        var L = lb.L, s = lb.ks, B = L.journey, cx = (B[0] + B[2]) / 2, cy = (B[1] + B[3]) / 2;
        var jp = lb._pb ? lb._pb(cx, cy) : lb._p(cx, cy), host = new cc.Node(), bi = HBArt.info('lobby3', 'btn_journey_big');
        host.setPosition(jp);
        host._sx = host._sy = 1;
        lb.stage.addChild(host, 30);
        var bg = HBArt.atBox(nineH('lobby3', 'btn_journey_big', (B[2] - B[0]) * s, (B[3] - B[1]) * s, Math.round(bi.w * L.jCaps[0]),
                                   Math.round(bi.w * L.jCaps[1])), 0, 0);
        bg._mk = 'lobby.btn_journey';
        host.addChild(bg, 0);
        // đèn lồng RỜI (lobby3/journey_lantern, Codex vẽ chung tờ với nút - kit/gen/cut_pj2.py): đứng thẳng, hộp alpha L.jLantern
        // khớp mockup (nướng vào nút thì Codex vẽ đèn to + lệch 10..25 px, 24/11)
        if (L.jLantern && HBArt.has('lobby3', 'journey_lantern')) {
            var LJ = L.jLantern, lt = HBArt.spriteA('lobby3', 'journey_lantern', (LJ[2] - LJ[0]) * s);
            HBArt.atBBox(lt, ((LJ[0] + LJ[2]) / 2 - cx) * s, -((LJ[1] + LJ[3]) / 2 - cy) * s, 'lobby3', 'journey_lantern');
            lt._mk = 'lobby.j_lantern';
            host.addChild(lt, 1);
        }
        var tl = lbl(HBText.J.BUTTON, L.jText[2] * s, { edge: NAVY_D, w: (B[2] - B[0]) * s * 0.76, mk: 'lobby.btn_journey/t' });
        tl.setPosition((L.jText[0] - cx) * s, -(L.jText[1] - cy) * s);
        host.addChild(tl, 2);
        // thẻ giờ cam gắn đáy nút: hộp alpha mockup, 3-slice giữ đồng hồ ; chữ trắng viền đỏ sẫm
        var T = L.jTag, ti = HBArt.info('lobby3', 'timer_tag_red'), tcx = (T[0] + T[2]) / 2, tcy = (T[1] + T[3]) / 2;
        var tg = HBArt.atBox(nineH('lobby3', 'timer_tag_red', (T[2] - T[0]) * s, (T[3] - T[1]) * s, Math.round(ti.w * L.jTagCaps[0]),
                                   Math.round(ti.w * L.jTagCaps[1])), (tcx - cx) * s, -(tcy - cy) * s);
        tg._mk = 'lobby.j_tag';
        host.addChild(tg, 3);
        var tt = lbl(HBJMeta.fmtLeft(HBJMeta.left(P)), L.jTagText[2] * s, { edge: [120, 24, 8], w: (T[2] - T[0]) * s * 0.6, mk: 'lobby.j_tag/t' });
        tt.setPosition((L.jTagText[0] - cx) * s, -(L.jTagText[1] - cy) * s);
        host.addChild(tt, 4);
        tt.runAction(cc.repeatForever(cc.sequence(cc.delayTime(1), cc.callFunc(function () {
            tt.setText(HBJMeta.fmtLeft(HBJMeta.left(HBSave.get())));
        }))));
        HBFx.popIn(host, 0.65, 0.4);
        host.runAction(cc.sequence(cc.delayTime(1.2), cc.callFunc(function () { HBFx.breathe(host, 0.04, 1.5); })));
        lb._jBtn = lb._btn(host, jp.x, jp.y, (B[2] - B[0]) * s + 10, (B[3] - B[1]) * s + 20, function () { lb.scene.toJourney(); });
        lb._jBtn.timer = tt;
    }

    return { Map: Map, intro: intro, complete: complete, chestPop: chestPop, won: won, lobbyHook: lobbyHook, nineH: nineH,
             MAP: MAP, INTRO: INTRO, DONE: DONE, CHEST: CHEST };
})();
