/**
 * PocketSortDragon.js — rồng con (NPC) và bộ popup của chủ đề BABY DRAGON BANQUET.
 *
 * Anh chốt chủ đề 30 (03/11/2026): NPC là một chú rồng con thú cưng ngó qua mép trên khung
 * bàn tính, ở góc trên-phải (mockup t30). Luật NPC của dự án (npc-dong-game-bai): NPC LUÔN
 * ĐỘNG ngay bản _dev đầu — không bao giờ là ảnh dán. Ở đây:
 *   - thở: thân nhô lên xuống 2,2% theo trục dọc, neo ở đáy (chỗ hai chân đặt lên khung);
 *   - lắc: nghiêng ±1,2° quanh đáy, chu kỳ 4,4 s, lệch pha với nhịp thở;
 *   - chớp mắt: 2,4–5,4 s một lần, ngẫu nhiên;
 *   - phản ứng: gộp được thì cười to + nhảy + bong bóng "Nice merge!" (chữ trong mockup);
 *     JACKPOT thì nhảy hai nhịp; bàn sắp đầy / thua thì tròn mắt ngạc nhiên.
 * Bốn khung mặt (calm / blink / laugh / wow) là bốn ảnh CÙNG CỠ đã canh trùng từng điểm ảnh
 * (cut_npc.py: phase correlation, lệch < 0,05 px). Khung "calm" nằm dưới luôn hiện; ba khung
 * kia nằm trên và chỉ HOÀ bằng opacity trong 0,06 s — không bật/tắt sprite theo nhịp (bật
 * tắt là giật, anh đã chê ở Gin).
 *
 * Mọi chữ dùng font của game (Lilita One, PS_FONT) — mockup vẽ đúng dáng chữ này.
 * ES5 thuần (SpiderMonkey của JSB không có cú pháp mới).
 */

var PSDragon = (function () {

    var INK_DARK = [72, 26, 10];        // viền chữ nâu sẫm của mockup (LEVEL, tiêu đề, số)

    function col(a) { return cc.color(a[0], a[1], a[2], a.length > 3 ? a[3] : 255); }

    /** Chữ của chủ đề: font game, viền dày theo cỡ chữ (outline = null thì không viền). */
    function text(s, size, fill, outline, ow) {
        var t = new ccui.Text('' + s, PS_FONT, size);
        t.setAnchorPoint(cc.p(0.5, 0.5));
        t.setColor(col(fill || [255, 255, 255]));
        if (outline && t.enableOutline) {
            t.enableOutline(col(outline.length > 3 ? outline : outline.concat([255])),
                            ow || Math.max(2, Math.round(size / 8)));
        }
        return t;
    }

    // ─── Rồng con ló đầu ─────────────────────────────────────────────────────────

    var FACES = ['blink', 'laugh', 'wow'];

    // Ảnh 'chat' (cm-reskin-art/cut/cut_chat.py): 426 x 207 px; cap 9-slice trái / phải / trên / dưới (dưới + phải
    // ôm trọn cái đuôi); đuôi nhô dưới thân 27 px, mũi đuôi cách mép phải 28 px. k = đv / px (viền nâu ~1,7 đv).
    // Thân tối thiểu theo cap (không bao giờ co dải giữa: Scale9 thu nhỏ loang trên GPU).
    var CHAT = { w: 426, h: 207, l: 54, r: 78, t: 39, b: 66, tail: 27, tipR: 28, k: 0.467,
                 padX: 18, padY: 10, minW: 70, minH: 40, comfy: 210 };

    /**
     * @param w     bề ngang hiển thị (đv thiết kế)
     * @param bub   bong bóng chat: { parent, z, at(), maxW, fs } — node + z chứa bóng (lớp trên HUD), at() trả
     *              MŨI ĐUÔI theo toạ độ parent, maxW bề ngang bóng tối đa, fs cỡ chữ (đv thiết kế)
     */
    function Npc(w, bub) {
        var root = new cc.Node();          // vị trí + cú nhảy
        var sway = new cc.Node();          // lắc quanh đáy
        var body = new cc.Node();          // thở (scaleY quanh đáy)
        root.addChild(sway);
        sway.addChild(body);

        var calm = PSAssets.make('npc_calm', w);
        calm.setAnchorPoint(cc.p(0.5, 0));
        body.addChild(calm, 0);
        var over = {}, i;
        for (i = 0; i < FACES.length; i++) {
            var sp = PSAssets.make('npc_' + FACES[i], w);
            sp.setAnchorPoint(cc.p(0.5, 0));
            sp.setOpacity(0);
            body.addChild(sp, 1);
            over[FACES[i]] = sp;
        }

        // JACKPOT (mockup b03): rồng GIƠ HAI NẮM TAY reo, tia vàng toả sau lưng. npc_cheer2 giữ CÙNG
        // tỉ lệ điểm ảnh với npc_calm (hai mắt cách 95 px) nên dùng đúng scale của calm; neo x 0,508
        // cho tâm hai mắt trùng calm, đáy (đường cắt ngang ngực) trùng đáy calm. Dáng khác hẳn calm
        // (tay giơ cao, không cầm đũa) nên lúc khung này hiện thì calm mờ đi — xem face().
        var cheer = PSAssets.make('npc_cheer2', 0);
        cheer.setScale(calm.getScale());
        cheer.setAnchorPoint(cc.p(0.508, 0));
        cheer.setOpacity(0);
        body.addChild(cheer, 2);
        over.cheer = cheer;
        // Tia toả nằm SAU thân (z -1 trong sway): chỉ hiện lúc reo JACKPOT.
        var rays = PSAssets.make('npc_rays', Math.round(w * 1.15));
        var raysS = rays.getScale();
        rays.setPosition(-Math.round(w * 0.02), Math.round(w * 0.55));
        rays.setOpacity(0);
        sway.addChild(rays, -1);

        body.runAction(cc.repeatForever(cc.sequence(
            cc.scaleTo(1.3, 1.0, 1.022).easing(cc.easeSineInOut()),
            cc.scaleTo(1.3, 1.0, 1.0).easing(cc.easeSineInOut()))));
        sway.runAction(cc.repeatForever(cc.sequence(
            cc.rotateTo(2.2, 1.2).easing(cc.easeSineInOut()),
            cc.rotateTo(2.2, -1.2).easing(cc.easeSineInOut()))));

        // Bong bóng CHAT (anh 05/11: "muốn thông báo như 1 câu chat xuất hiện trong box chat npc nói ra, box
        // chat to nhỏ tùy thuộc độ dài text"). Ảnh Codex 'chat' 426 x 207 (kem, viền nâu + chỉ vàng, đuôi ở góc
        // dưới-phải) kéo 9-slice theo câu ở MỘT tỉ lệ cố định CHAT.k — góc / viền không bao giờ co, dải giữa
        // chỉ giãn ra. Gốc node `bn` = MŨI ĐUÔI (bub.at()), nên bóng bung ra từ chỗ rồng nói.
        var bn = null, bs = null, bt = null;
        if (bub) {
            bn = new cc.Node();
            bn.setCascadeOpacityEnabled(true);
            bn.setVisible(false);
            bub.parent.addChild(bn, bub.z || 0);
            bs = new ccui.Scale9Sprite(PSAssets.path('chat'));
            bs.setCapInsets(cc.rect(CHAT.l, CHAT.t, CHAT.w - CHAT.l - CHAT.r, CHAT.h - CHAT.t - CHAT.b));
            bs.setAnchorPoint(cc.p(1, 0));
            bs.setScale(CHAT.k);
            bn.addChild(bs, 0);
            bt = text('', bub.fs || 18, [74, 34, 16]);
            if (bt.setTextHorizontalAlignment) bt.setTextHorizontalAlignment(1);
            bn.addChild(bt, 1);
        }

        /**
         * Ngắt câu cho bóng gọn: tối đa 3 dòng, mỗi dòng không quá `lim`, và các dòng DÀI ĐỀU nhau (không để
         * một chữ lẻ loi ở dòng cuối kiểu "... LEVEL / 11)"). Đo bằng chính nhãn bt. Câu có sẵn '\n' thì giữ.
         */
        function greedy(words, lim) {
            var lines = [], cur = '', j;
            for (j = 0; j < words.length; j++) {
                var cand = cur ? cur + ' ' + words[j] : words[j];
                bt.setString(cand);
                if (cur && bt.getContentSize().width > lim) { lines.push(cur); cur = words[j]; }
                else cur = cand;
            }
            lines.push(cur);
            return lines;
        }
        function wrap(str, lim) {
            if (str.indexOf('\n') >= 0) return str;
            var words = str.split(' ');
            bt.setString(str);
            var full = bt.getContentSize().width;
            if (full <= lim || words.length < 2) return str;
            var n = Math.min(3, greedy(words, lim).length), L, best = null;
            for (L = full / n; L <= lim + 0.5; L += Math.max(4, lim * 0.04)) {
                best = greedy(words, L);
                if (best.length <= n) break;
            }
            if (!best || best.length > 3) best = greedy(words, lim);
            return best.join('\n');
        }

        var self = {
            node: root,
            _face: null,

            /** Hoà sang một khung mặt trong `hold` giây rồi hoà về calm. */
            face: function (name, hold) {
                var k;
                for (k in over) {
                    if (!over.hasOwnProperty(k)) continue;
                    over[k].stopAllActions();
                    if (k !== name) over[k].runAction(cc.fadeTo(0.06, 0));
                }
                // Khung "cheer" khác dáng calm nên calm mờ đi suốt lúc nó hiện (không thì đũa và chân
                // calm lòi ra quanh hai cánh tay giơ cao); mặt khác thì calm luôn hiện bên dưới.
                calm.stopAllActions();
                if (name === 'cheer' && over.cheer) {
                    calm.runAction(cc.sequence(cc.fadeTo(0.06, 0), cc.delayTime(hold), cc.fadeTo(0.08, 255)));
                } else {
                    calm.runAction(cc.fadeTo(0.06, 255));
                }
                if (!over[name]) { self._face = null; return; }
                self._face = name;
                over[name].runAction(cc.sequence(
                    cc.fadeTo(0.06, 255), cc.delayTime(hold),
                    cc.fadeTo(0.08, 0),
                    cc.callFunc(function () { if (self._face === name) self._face = null; })));
            },

            /** Rồng nói một câu trong bong bóng chat cỡ theo câu. Rồng đang ẩn thì không nói (trả false). */
            say: function (str, hold) {
                if (!bn || self._hidden) return false;
                var k = CHAT.k, padX = CHAT.padX, padY = CHAT.padY;
                var maxW = Math.max(CHAT.minW, bub.maxW || 300);
                bt.setScale(1);
                // Bóng gọn: câu dài ngắt dòng ở bề ngang 'dễ đọc' CHAT.comfy (không kéo dài hết cỡ sang trái, đè thẻ
                // mục tiêu), chỉ khi bub.maxW hẹp hơn mới theo maxW.
                bt.setString(wrap('' + str, Math.min(maxW, CHAT.comfy) - padX * 2));
                var cs = bt.getContentSize();
                // Từ đơn quá dài (hiếm) thì thu chữ cho lọt; còn lại chữ luôn đúng cỡ, bóng giãn theo chữ.
                var sc = Math.min(1, (maxW - padX * 2) / Math.max(1, cs.width));
                bt.setScale(sc);
                var bw = Math.round(Math.max(CHAT.minW, cs.width * sc + padX * 2));
                var bh = Math.round(Math.max(CHAT.minH, cs.height * sc + padY * 2));     // thân, không kể đuôi
                var tail = CHAT.tail * k;
                bs.setContentSize(cc.size(Math.round(bw / k), Math.round((bh + tail) / k)));
                // Mũi đuôi = gốc bn; ảnh neo góc dưới-phải lệch theo đúng chỗ mũi trong ảnh.
                bs.setPosition(Math.round(CHAT.tipR * k), 0);
                bt.setPosition(Math.round(CHAT.tipR * k - bw / 2), Math.round(tail + bh / 2 + 1));
                var at = bub.at();
                // Đỉnh bóng không trồi khỏi đỉnh màn (bub.top): lỡ cao quá thì hạ cả bóng xuống.
                var y = at.y;
                if (bub.top && y + tail + bh > bub.top) y = bub.top - tail - bh;
                bn.setPosition(at.x, y);
                bn.stopAllActions();
                bn.setVisible(true);
                bn.setScale(0.2);
                bn.setOpacity(255);
                bn.runAction(cc.sequence(
                    cc.scaleTo(0.18, 1.0).easing(cc.easeBackOut()),
                    cc.delayTime(hold || 1.3),
                    cc.spawn(cc.scaleTo(0.14, 0.6), cc.fadeOut(0.14)),
                    cc.callFunc(function () { bn.setVisible(false); })));
                return true;
            },

            /** Rồng ẩn / có bảng mở: bóng đang hiện cũng tắt theo. */
            hush: function () {
                if (!bn) return;
                bn.stopAllActions();
                bn.setVisible(false);
            },

            hop: function (n, h) {
                root.stopActionByTag(77);
                root.setPosition(self._x, self._y);
                var seq = [], j;
                for (j = 0; j < n; j++) {
                    seq.push(cc.moveTo(0.12, cc.p(self._x, self._y + h)).easing(cc.easeSineOut()));
                    seq.push(cc.moveTo(0.14, cc.p(self._x, self._y)).easing(cc.easeSineIn()));
                }
                var a = cc.sequence(seq);
                a.setTag(77);
                root.runAction(a);
            },

            setPos: function (x, y) { self._x = x; self._y = y; root.setPosition(x, y); },

            /** Thu nhỏ rồi ẩn (rồng "chui vào" huy hiệu tutorial) / bật ra lại. */
            hide: function () {
                self._hidden = true;
                self.hush();
                root.stopActionByTag(78);
                var a = cc.sequence(cc.scaleTo(0.16, 0.2).easing(cc.easeSineIn()),
                                    cc.callFunc(function () { root.setVisible(false); }));
                a.setTag(78);
                root.runAction(a);
            },
            show: function () {
                if (!self._hidden) return;
                self._hidden = false;
                root.stopActionByTag(78);
                root.setVisible(true);
                root.setScale(0.2);
                var a = cc.scaleTo(0.26, 1.0).easing(cc.easeBackOut());
                a.setTag(78);
                root.runAction(a);
            },

            react: function (kind) {
                if (kind === 'merge') {
                    self.face('laugh', 0.9);
                    self.hop(1, Math.round(w * 0.06));
                    self.say('Nice\nmerge!', 1.1);
                } else if (kind === 'combo2') {
                    // Chuỗi gộp (04/11): phản ứng mạnh dần — cười -> nhảy hai nhịp -> giơ hai tay reo (x4+).
                    self.face('laugh', 0.9);
                    self.hop(1, Math.round(w * 0.07));
                    self.say('Combo!', 1.0);
                } else if (kind === 'combo3') {
                    self.face('laugh', 1.1);
                    self.hop(2, Math.round(w * 0.09));
                    self.say('Great!', 1.1);
                } else if (kind === 'jackpot' || kind === 'combo4') {
                    self.face('cheer', 1.6);
                    self.hop(kind === 'jackpot' ? 2 : 3, Math.round(w * 0.09));
                    self.say(kind === 'jackpot' ? 'JACKPOT!' : 'Amazing!', 1.4);
                    // Tia bung ra, nhịp ba lần theo cú nhảy, xoay chậm rồi tan (~1,75 s, khớp khung mặt).
                    rays.stopAllActions();
                    rays.setRotation(0);
                    rays.setScale(raysS * 0.6);
                    rays.setOpacity(0);
                    rays.runAction(cc.sequence(
                        cc.spawn(cc.fadeTo(0.10, 255), cc.scaleTo(0.18, raysS * 1.05).easing(cc.easeBackOut())),
                        cc.repeat(cc.sequence(cc.scaleTo(0.22, raysS * 0.94), cc.scaleTo(0.22, raysS * 1.06)), 3),
                        cc.spawn(cc.fadeTo(0.25, 0), cc.scaleTo(0.25, raysS * 1.15))));
                    rays.runAction(cc.rotateBy(1.75, 24));
                } else if (kind === 'wow') {
                    self.face('wow', 1.3);
                } else if (kind === 'happy') {
                    self.face('laugh', 0.8);
                    self.hop(1, Math.round(w * 0.04));
                }
            }
        };

        // Chớp mắt ngẫu nhiên. Hẹn giờ là action trên một node con (chết theo NPC, không
        // treo lại sau khi rời scene). Đang cười / ngạc nhiên thì bỏ lượt chớp.
        var tick = new cc.Node();
        root.addChild(tick);
        var next = function () {
            tick.runAction(cc.sequence(cc.delayTime(2.4 + Math.random() * 3.0), cc.callFunc(function () {
                if (!self._face) {
                    self.face('blink', Math.random() < 0.2 ? 0.05 : 0.09);
                    // Thỉnh thoảng chớp đúp cho đỡ đều như máy.
                    if (Math.random() < 0.25) {
                        tick.runAction(cc.sequence(cc.delayTime(0.26), cc.callFunc(function () {
                            if (!self._face) self.face('blink', 0.07);
                        })));
                    }
                }
                next();
            })));
        };
        next();

        return self;
    }

    // ─── Rồng con TOÀN THÂN vẫy tay (cảnh chào lần đầu, mockup c_welcome_mock 04/11) ─────────────
    //
    // Ba mảnh Codex CÙNG tỉ lệ điểm ảnh (cut_wave.py, hệ số 0,5): thân không có tay vẫy, tay vẫy (xoay quanh
    // vai, nằm SAU thân để gốc tay khuất sau vai), miếng hai mắt nhắm (đè khít hai mắt, canh ECC; hoà bằng
    // opacity như npc_blink, không bật/tắt). WAVE = số cut_wave.py in ra, đơn vị px ẢNH THÂN, gốc = giữa đáy
    // ảnh thân, y hướng lên. Tay vẫy -16° .. -34° (cocos: dương = chiều kim đồng hồ) — đã ướm trên ảnh ghép.
    // Luật NPC luôn động: thở (scaleY quanh chân), vẫy tay liên tục, chớp mắt ngẫu nhiên.
    var WAVE = { bodyW: 338, bodyH: 470, shX: -44.0, shY: 188.5, armAX: 0.778, armAY: 0.156, blX: -4.2, blY: 320.8 };

    function Waver(h) {
        var k = h / WAVE.bodyH;
        var root = new cc.Node();          // vị trí, cú nhảy vào, chuyến bay về nóc bàn
        var sq = new cc.Node();            // nhún khi chạm đất + nhảy nhẹ khi sang câu (neo ở chân)
        var body = new cc.Node();          // thở
        root.setCascadeOpacityEnabled(true);
        sq.setCascadeOpacityEnabled(true);
        body.setCascadeOpacityEnabled(true);
        root.addChild(sq);
        sq.addChild(body);

        var arm = PSAssets.make('npc_wave_arm', 0);
        arm.setScale(k);
        arm.setAnchorPoint(cc.p(WAVE.armAX, WAVE.armAY));
        arm.setPosition(WAVE.shX * k, WAVE.shY * k);
        arm.setRotation(-25);
        body.addChild(arm, 0);
        var trunk = PSAssets.make('npc_wave_body', 0);
        trunk.setScale(k);
        trunk.setAnchorPoint(cc.p(0.5, 0));
        body.addChild(trunk, 1);
        var lid = PSAssets.make('npc_wave_blink', 0);
        lid.setScale(k);
        lid.setPosition(WAVE.blX * k, WAVE.blY * k);
        lid.setOpacity(0);
        body.addChild(lid, 2);

        arm.runAction(cc.repeatForever(cc.sequence(
            cc.rotateTo(0.30, -34).easing(cc.easeSineInOut()),
            cc.rotateTo(0.30, -16).easing(cc.easeSineInOut()))));
        body.runAction(cc.repeatForever(cc.sequence(
            cc.scaleTo(1.1, 1.0, 1.025).easing(cc.easeSineInOut()),
            cc.scaleTo(1.1, 1.0, 1.0).easing(cc.easeSineInOut()))));

        var tick = new cc.Node();
        root.addChild(tick);
        var next = function () {
            tick.runAction(cc.sequence(cc.delayTime(1.6 + Math.random() * 2.2), cc.callFunc(function () {
                lid.stopAllActions();
                lid.runAction(cc.sequence(cc.fadeTo(0.05, 255), cc.delayTime(0.09), cc.fadeTo(0.07, 0)));
                next();
            })));
        };
        next();

        return {
            node: root,
            h: h,
            w: Math.round(WAVE.bodyW * k),
            /** Nhún khi chạm đất: bẹt xuống quanh chân rồi bật về. */
            squash: function () {
                sq.stopActionByTag(4);
                sq.setScale(1);
                var a = cc.sequence(cc.scaleTo(0.06, 1.10, 0.88),
                                    cc.scaleTo(0.18, 1.0, 1.0).easing(cc.easeBackOut()));
                a.setTag(4);
                sq.runAction(a);
            },
            /** Nảy nhẹ tại chỗ (sang câu thoại mới). */
            hop: function (hh) {
                sq.stopActionByTag(5);
                sq.setPosition(0, 0);
                var a = cc.sequence(cc.moveTo(0.10, cc.p(0, hh)).easing(cc.easeSineOut()),
                                    cc.moveTo(0.12, cc.p(0, 0)).easing(cc.easeSineIn()));
                a.setTag(5);
                sq.runAction(a);
            }
        };
    }

    // ─── Popup chung của chủ đề ──────────────────────────────────────────────────
    //
    // Khung sơn mài đỏ viền vàng mảnh, mây vàng nhỏ bốn góc, lòng kem (bd/pop_panel 700x889,
    // Codex vẽ lại 04/11 theo mảnh cắt mockup b08), băng tiêu đề vắt qua mép trên, đầu rồng
    // vàng trên nóc, nút X đỏ góc phải. Màu nút theo vai trò (mockup): xanh lá = đi tiếp,
    // vàng + icon video = xem quảng cáo / thưởng, kem = trung tính, đỏ = huỷ / bỏ cuộc.
    //
    // MỌI SỐ ĐO LÀ CỦA TỪNG BẢNG (mockup b04/b05/b06/b08 khác nhau từng chút), truyền qua `o`;
    // pw x ph là hình chữ nhật VÀNH VÀNG NGOÀI CÙNG (thứ đo được trên mockup), không phải ảnh.

    // Vành vàng ngoài cùng nằm trong ảnh pop_panel cách mép trái/phải 5 px, trên 21, dưới 3.
    var PANEL_PAD = { l: 5, r: 5, t: 21, b: 3 };
    var PANEL_CAP = 130;          // góc 9-slice (px ảnh): ôm trọn mây góc + góc bo của lòng kem
    var PANEL_K   = 0.448;        // đv / px ảnh: vành (vàng + đỏ + chỉ vàng) 58 px -> 26 đv như mockup

    var BTN = {
        green: { img: 'btn_green', ink: [255, 255, 255], line: [28, 92, 18] },
        gold:  { img: 'btn_gold',  ink: [255, 255, 255], line: [138, 62, 8] },
        cream: { img: 'btn_cream', ink: [78, 30, 12],    line: null },     // nâu sẫm như mockup b05
        red:   { img: 'btn_red',   ink: [255, 255, 255], line: [112, 18, 18] }
    };

    /** Lớp tối màu mận phủ cả màn (mockup: "dimmed with a dark plum overlay"). */
    function dim(W, H, a) {
        var d = new cc.DrawNode();
        var c = cc.color(40, 14, 40, a || 200);
        d.drawRect(cc.p(0, 0), cc.p(W, H), c, 0, c);
        return d;
    }

    /**
     * Thân popup: vành vàng ngoài cùng tâm (cx, cy), cỡ pw x ph; băng tiêu đề + đầu rồng + X.
     * o (tuỳ chọn, mọi toạ độ tính từ TÂM VÀNH, đv):
     *   k                 đv / px ảnh khung (mặc định PANEL_K)
     *   rib, ribW, ribY   ảnh băng ('pop_ribbon' | 'pop_title_red' | 'lvl_ribbon_red'), bề ngang,
     *                     tâm y; noRib = true thì không có băng
     *   ts, tX, tY, tCol, tInk, tOw   cỡ / tâm x, y / màu chữ / màu viền / độ dày viền tiêu đề
     *   crW, crY          bề ngang / tâm y đầu rồng ('pop_crest'); noCrest = true thì không có
     *   cs, clX, clY      cỡ / tâm nút X
     * Trả { closeBox } — hộp chạm của nút X theo toạ độ của `node`.
     */
    function panel(node, cx, cy, pw, ph, title, z, o) {
        z = z || 1;
        o = o || {};
        var k = o.k || PANEL_K;
        var bd = PSAssets.nine('pop_panel', pw + (PANEL_PAD.l + PANEL_PAD.r) * k,
                               ph + (PANEL_PAD.t + PANEL_PAD.b) * k,
                               [PANEL_CAP, PANEL_CAP, PANEL_CAP, PANEL_CAP], k);
        bd.setPosition(cx + (PANEL_PAD.r - PANEL_PAD.l) * k / 2, cy + (PANEL_PAD.t - PANEL_PAD.b) * k / 2);
        node.addChild(bd, z);

        var rw = o.ribW || Math.round(pw * 0.72);
        var ry = cy + (o.ribY !== undefined ? o.ribY : ph / 2 - 30);
        if (!o.noRib) {
            var rib = PSAssets.make(o.rib || 'pop_ribbon', rw);
            rib.setPosition(cx, ry);
            node.addChild(rib, z + 2);
        }

        if (!o.noCrest) {
            var crest = PSAssets.make('pop_crest', o.crW || Math.round(pw * 0.30));
            crest.setPosition(cx, cy + (o.crY !== undefined ? o.crY : ph / 2 + 18));
            node.addChild(crest, z + 1);
        }

        if (title) {
            var ts = o.ts || Math.round(rw * 0.13);
            var tt = text(title, ts, o.tCol || [255, 250, 236], o.tInk || INK_DARK,
                          o.tOw || Math.max(2, Math.round(ts / 7)));
            tt.setPosition(cx + (o.tX || 0), cy + (o.tY !== undefined ? o.tY : ry - cy + 4));
            node.addChild(tt, z + 3);
            var lim = rw * 0.80, tw = tt.getContentSize().width;
            if (tw > lim) tt.setScale(lim / tw);
        }

        var cs = o.cs || 50;
        var close = PSAssets.make('pop_close', cs);
        var clx = cx + (o.clX !== undefined ? o.clX : pw / 2 - 22);
        var cly = cy + (o.clY !== undefined ? o.clY : ph / 2 - 20);
        close.setPosition(clx, cly);
        node.addChild(close, z + 4);
        var hb = Math.max(cs * 1.5, 64);
        return { closeBox: { x: clx - hb / 2, y: cly - hb / 2, w: hb, h: hb } };
    }

    /**
     * Nút viên thuốc theo vai trò, có icon tuỳ chọn. Trả nhãn chữ (để đổi chữ).
     * video: false | true (icon ico_video) | tên ảnh icon.
     * o (tuỳ chọn, đv, so với tâm nút): ts cỡ chữ; tx, ty tâm chữ; iw bề ngang icon; ix, iy tâm icon.
     */
    function button(node, kind, cx, cy, w, h, label, video, z, o) {
        var B = BTN[kind] || BTN.green;
        z = z || 5;
        o = o || {};
        var bg = PSAssets.button9(B.img, w, h, Math.round(155 * 0.5));
        bg.setPosition(cx, cy);
        node.addChild(bg, z);
        var ts = o.ts || Math.max(16, Math.round(h * 0.42));
        var t = text(label, ts, B.ink, B.line, Math.max(2, Math.round(ts / 8)));
        var tx = cx + (o.tx || 0);
        if (video) {
            var iw = o.iw || Math.round(h * 0.56);
            var vi = PSAssets.make(video === true ? 'ico_video' : video, iw);
            if (o.ix !== undefined) {
                vi.setPosition(cx + o.ix, cy + (o.iy || 1));
            } else {
                var tw0 = t.getContentSize().width;
                var gap = Math.round(h * 0.12);
                var total = iw + gap + tw0;
                vi.setPosition(cx - total / 2 + iw / 2, cy + 1);
                if (o.tx === undefined) tx = cx - total / 2 + iw + gap + tw0 / 2;
            }
            node.addChild(vi, z + 1);
        }
        t.setPosition(tx, cy + (o.ty !== undefined ? o.ty : Math.round(h * 0.03)));
        node.addChild(t, z + 2);
        var lim = w * (video ? 0.66 : 0.84), tw = t.getContentSize().width;
        if (tw > lim) t.setScale(lim / tw);
        return t;
    }

    return {
        INK_DARK: INK_DARK,
        col: col,
        text: text,
        Npc: Npc,
        Waver: Waver,
        dim: dim,
        panel: panel,
        button: button
    };
})();
