// FILE: src/jsGames/HopBox/HBGuide.js
/**
 * Hướng dẫn trong màn của Chick Carton, đúng nhịp gốc (MvpGamePageController, NGHIEN-CUU Phụ lục C §8):
 *   - màn 1: toast "Drag the tray!" + tay kéo một khay đi 3 ô trong 0,9 s (FirstLevelGuideMoveDistanceInCells 3,
 *     FirstLevelGuideMoveDuration 0.9), lặp tới khi người chơi chạm kéo; khay + đường kéo theo lời giải dựng sẵn (lv.sol[0]).
 *   - mở booster (màn 8 Magnet / 12 Claw / 16 Shrinker): sau popup Item Unlocked (icon bay về ô), tay chỉ ô booster (không ép
 *     dùng); LẦN ĐẦU mỗi booster thêm lớp tối trừ ô + bóng thoại nói booster làm gì; bấm ô -> tay (+ lỗ sáng + bóng thoại lần
 *     đầu) chuyển sang đích nên dùng (khay / bé); dùng xong / bỏ thì tắt.
 * board.guide = {kind, nodes[]}; clear(board) gỡ hết.
 */
var HBGuide = (function () {
    var HAND_W = 150, DIM_A = 165;

    function hand(board, z) {
        var h = HBArt.spriteW('fx', 'hand', HAND_W), it = HBArt.info('fx', 'hand');
        if (it && it.tip) h.setAnchorPoint(it.tip[0] / it.w, 1 - it.tip[1] / it.h);
        else h.setAnchorPoint(0.3, 0.92);           // đầu ngón trỏ (trên-trái hình tay chỉ)
        board.stage.addChild(h, z || 95);
        return h;
    }

    function clear(board) {
        var g = board.guide;
        board.guide = null;
        if (!g) return;
        for (var i = 0; i < g.nodes.length; i++) if (g.nodes[i] && g.nodes[i].getParent()) g.nodes[i].removeFromParent(true);
    }

    /** Màn 1: toast + tay kéo khay đầu tiên của lời giải 3 ô / 0,9 s. */
    function dragTutorial(board) {
        clear(board);
        var B = board.B, lv = board.lv, sol = lv.sol && lv.sol[0], pi = -1, dx = 1, dy = 0, i;
        if (sol) { pi = B.byId[sol[0]]; dx = sol[1]; dy = sol[2]; }
        if (pi === undefined || pi < 0) pi = 0;
        var cs = B.cells[pi], cx = 0, cy = 0;
        for (i = 0; i < cs.length; i++) { cx += B.px[pi] + cs[i][0] + 0.5; cy += B.py[pi] + cs[i][1] + 0.5; }
        cx /= cs.length; cy /= cs.length;
        // đi được bao nhiêu ô theo hướng đó (tối đa 3) trên bản sao
        var cp = HBCore.create(lv, { events: false, immediateDispenser: true }), n = 0;
        while (n < HBTune.fx.guideCells && cp.tryStep(pi, dx, dy)) n++;
        if (n === 0) n = 1;
        var C = board.C, x0 = board.ox + cx * C, y0 = board.oy - cy * C, x1 = x0 + dx * n * C, y1 = y0 - dy * n * C;
        var t = HBUi.toast(board, HBText.DRAG_TUT, board.topY - 70, 0, 96);
        var h = hand(board, 97);
        h.setPosition(x0, y0);
        h.runAction(cc.repeatForever(cc.sequence(
            cc.callFunc(function () { h.setPosition(x0, y0); h.setOpacity(0); }),
            cc.spawn(cc.fadeIn(0.15), cc.scaleTo(0.15, h._sx * 0.9)),
            cc.moveTo(HBTune.fx.guideTime, cc.p(x1, y1)).easing(cc.easeSineInOut()),
            cc.spawn(cc.fadeOut(0.25), cc.scaleTo(0.25, h._sx)),
            cc.delayTime(0.35))));
        board.guide = { kind: 'drag', nodes: [t, h] };
    }

    /** Người chơi bắt đầu kéo: tắt hướng dẫn kéo (đã hiểu thao tác). */
    function touched(board) {
        if (!board.guide) return;
        if (board.guide.kind === 'drag') { HBSave.get().seen.tut_drag = 1; HBSave.flush(); }
        clear(board);                         // booster: không ép dùng - kéo khay là bỏ hướng dẫn
    }

    /**
     * Lớp tối phủ cả màn TRỪ các hình `shapes` (node sprite đặt sẵn toạ độ stage): cc.ClippingNode ĐẢO, khuôn = sprite (alpha >
     * 0,5; CẤM DrawNode làm khuôn - JSB ra ô vuông). "Chỉ sáng phần đang nói" (luật tutorial). Không chặn chạm (không phải Pop).
     */
    function spot(board, shapes, z) {
        var st = new cc.Node(), i;
        for (i = 0; i < shapes.length; i++) st.addChild(shapes[i]);
        var clip = new cc.ClippingNode(st);
        clip.setInverted(true);
        clip.setAlphaThreshold(0.5);
        var dim = new cc.LayerColor(cc.color(26, 18, 8, DIM_A), 1084, board.HH + 4);
        dim.setPosition(-2, -2);
        clip.addChild(dim);
        board.stage.addChild(clip, z || 90);
        clip._mk = 'guide.dim';
        dim.setOpacity(0);
        dim.runAction(cc.fadeTo(0.25, DIM_A));
        return clip;
    }
    /** Khuôn chữ nhật bo góc (ảnh ô booster, co lệch được) tâm (x, y) cỡ w x h - lỗ sáng quanh ô / bé. */
    function holeRect(x, y, w, h) {
        var it = HBArt.info('ui', 'slot'), sp = HBArt.sprite('ui', 'slot'), b = it && it.bbox ? it.bbox : [0, 0, 1, 1];
        if (!it) return sp;
        var sx = w / (b[2] - b[0]), sy = h / (b[3] - b[1]);
        sp.setScale(sx, sy);
        sp.setPosition(x - ((b[0] + b[2]) / 2 - it.w / 2) * sx, y + ((b[1] + b[3]) / 2 - it.h / 2) * sy);
        return sp;
    }
    /**
     * Bóng thoại kem liền mảnh chỉ vào (x, y) stage. dir 'down': bóng DƯỚI điểm (đuôi trên, bubble_tail_top); 'up': bóng TRÊN
     * điểm (đuôi dưới-trái bubble_tail_bl, đỉnh đuôi nguồn (84, 326); sát mép phải thì lật). Kẹp trong màn [16, 1064].
     * Trả {nodes, box: [trái, dưới, phải, trên]} (stage, y lên).
     */
    function bubble(board, x, y, str, dir, z) {
        var bw = 600, out = [], bub, f, k, box, i;
        var bt = HBArt.info('guide', 'bubble_tail_top'), bb = bt && bt.bbox ? bt.bbox : [0, 0, 636, 351];
        var bl = HBArt.info('guide', 'bubble_tail_bl'), b2 = bl && bl.bbox ? bl.bbox : [0, 0, 622, 335];
        if (dir === 'down' || !bl) {
            var hT = (bb[3] - bb[1]) * bw / (bb[2] - bb[0]);
            bub = HBArt.spriteW('guide', 'bubble_tail_top', bw * (bt ? bt.w : 636) / (bb[2] - bb[0]));
            var cx = Math.max(16 + bw / 2, Math.min(1064 - bw / 2, x));
            HBArt.atBBox(bub, cx, y - hT / 2, 'guide', 'bubble_tail_top');
            f = HBArt.faceOff('guide', 'bubble_tail_top', bub);
            box = [cx - bw / 2, y - hT, cx + bw / 2, y];
        } else {
            bub = HBArt.spriteW('guide', 'bubble_tail_bl', bw * bl.w / (b2[2] - b2[0]));
            k = bub._sy || 1;
            var flip = x + (b2[2] - 84) * k > 1064, sg = flip ? -1 : 1;
            f = HBArt.faceOff('guide', 'bubble_tail_bl', bub);
            f.x *= sg;
            bub.setPosition(x + sg * (bl.w / 2 - 84) * k, y + (326 - bl.h / 2) * k);
            if (flip) bub.setScaleX(-bub._sx);
            var l = x - sg * (84 - b2[0]) * k, r = x + sg * (b2[2] - 84) * k;
            box = [Math.min(l, r), y, Math.max(l, r), y + (326 - b2[1]) * k];
        }
        bub._mk = 'guide.bubble';
        board.stage.addChild(bub, z || 96);
        out.push(bub);
        var lb = HBArt.label(str, 40, { plain: true, wrap: f.w * 0.86, mk: 'guide.bubble/t' });
        lb.setPosition(bub.getPositionX() + f.x, bub.getPositionY() + f.y);
        board.stage.addChild(lb, (z || 96) + 1);
        out.push(lb);
        // bóng nảy vào (bung cả khối)
        for (i = 0; i < out.length; i++) {
            var n = out[i], sx = n.getScaleX(), sy = n.getScaleY();
            n.setScale(sx * 0.6, sy * 0.6);
            n.runAction(cc.sequence(cc.delayTime(0.15), cc.scaleTo(0.25, sx, sy).easing(cc.easeBackOut())));
        }
        return { nodes: out, box: box };
    }

    /**
     * Sau Item Unlocked (icon đã bay về ô): ô vừa mở mời bấm (khung sáng nhấp nháy + tay chạm). LẦN ĐẦU mỗi booster
     * (P.seen['tut_' + k]): cả màn tối trừ ô đó + bóng thoại ngắn (HBText.BO_TUT[k][0]) nói booster làm gì, ở TRÊN ô, không che ô.
     * Không ép dùng (gốc NGHIEN-CUU §476): kéo khay là tắt.
     */
    function boosterSlot(board, k) {
        clear(board);
        var d = board._slotIcon ? board._slotIcon(k) : null, s = d ? d.s : board.slots[HBMeta.BOOSTERS.indexOf(k)];
        if (!s) return;
        var P = HBSave.get(), first = !P.seen['tut_' + k] && !!(HBText.BO_TUT && HBText.BO_TUT[k]), nodes = [], i;
        var h = hand(board, 97);
        h._mk = 'guide.hand';
        h.setPosition(s.x + 20, s.y + 10);
        h.runAction(cc.repeatForever(cc.sequence(cc.moveBy(0.35, cc.p(18, -24)).easing(cc.easeSineInOut()),
            cc.moveBy(0.35, cc.p(-18, 24)).easing(cc.easeSineInOut()))));
        nodes.push(h);
        // khung sáng nhấp nháy: con của ô, DƯỚI icon (ruột kem đặc - trước đặt trên stage z 32 nên che mất icon vừa bay về)
        var ring = HBArt.nine('ui', 'slot_on', s.w * 1.125, s.h * 1.127, 80);
        ring.setPosition(0, 0);
        s.node.addChild(ring, 0);
        ring.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.4, 90), cc.fadeTo(0.4, 255))));
        nodes.push(ring);
        var g = { kind: 'slot', k: k, nodes: nodes, bo: first, tx: s.x, ty: s.y };
        if (first) {
            P.seen['tut_' + k] = 1;
            HBSave.flush();
            nodes.push(spot(board, [holeRect(s.x, s.y, s.w * 1.2, s.h * 1.2)], 90));
            var bu = bubble(board, s.x, s.y + s.h * 0.62, HBText.BO_TUT[k][0], 'up');
            for (i = 0; i < bu.nodes.length; i++) nodes.push(bu.nodes[i]);
            g.bubble = bu.box;
            g.hole = [s.x - s.w * 0.6, s.y - s.h * 0.6, s.x + s.w * 0.6, s.y + s.h * 0.6];
        }
        board.guide = g;
        if (board._log) board._log.push('guide:slot:' + k + (first ? ':tut' : ''));
    }

    /**
     * Đã bấm ô booster (sau Item Unlocked): tay chuyển sang đích nên dùng - magnet: khay còn thiếu nhiều nhất; claw (màn 12):
     * bé trên bàn kẹp được (gần tâm bàn nhất); shrinker (màn 16): khay to nhất thu được. Lần đầu (guide.bo): cả màn tối trừ đích
     * (khuôn = bản sao HÌNH khay / ô bo góc quanh bé) + bóng thoại HBText.BO_TUT[k][1] dưới đích (đủ chỗ trên kệ) hoặc trên đích.
     */
    function armed(board) {
        if (!board.guide || board.guide.kind !== 'slot') return;
        var k = board.guide.k, tut = board.guide.bo;
        clear(board);
        var B = board.B, best = -1, br = -1, i, C = board.C, x, y, top, bot, cx, l0, r0x, shapes = [];
        if (k === 'claw') {
            var mx = (board.fb.minx + board.fb.maxx + 1) / 2, my = (board.fb.miny + board.fb.maxy + 1) / 2;
            for (i = 0; i < B.C; i++) {
                if (!board.cats[i] || !HBBoost.canClaw(B, i)) continue;
                var dd = -((B.cx[i] + 0.5 - mx) * (B.cx[i] + 0.5 - mx) + (B.cy[i] + 0.5 - my) * (B.cy[i] + 0.5 - my));
                if (best < 0 || dd > br) { br = dd; best = i; }
            }
            if (best < 0) return;
            x = board.ox + (B.cx[best] + 0.5) * C; y = board.oy - (B.cy[best] + 0.5) * C;
            cx = x; top = y + C * 0.56; bot = y - C * 0.56; l0 = x - C * 0.56; r0x = x + C * 0.56;
            // lỗ sáng = HÌNH con gà (anh 24/11 "ko sáng nền đứng của gà được gợi ý"), thiếu khung thì ô bo góc như cũ
            if (tut) {
                var sc = board.cats[best] && board.cats[best]._sp ? silCopy(board, board.cats[best]._sp, 1.06) : null;
                shapes.push(sc || holeRect(x, y, C * 1.12, C * 1.12));
            }
        } else {
            for (i = 0; i < B.P; i++) {
                if (B.rem[i] || !(k === 'shrinker' ? HBBoost.canShrink(B, i, board.level) : HBBoost.canMagnet(B, i))) continue;
                var r = k === 'shrinker' ? B.cells[i].length : B.remaining(i);
                if (r > br) { br = r; best = i; }
            }
            if (best < 0) return;
            var p = board._trayPos(best), cs = B.cells[best], c0 = 99, c1 = -1, q0 = 99, q1 = -1;
            for (i = 0; i < cs.length; i++) {
                c0 = Math.min(c0, cs[i][0]); c1 = Math.max(c1, cs[i][0]); q0 = Math.min(q0, cs[i][1]); q1 = Math.max(q1, cs[i][1]);
            }
            x = board.ox + p.x + (cs[0][0] + 0.5) * C; y = board.oy + p.y - (cs[0][1] + 0.5) * C;
            cx = board.ox + p.x + (c0 + c1 + 1) / 2 * C; top = board.oy + p.y - q0 * C; bot = board.oy + p.y - (q1 + 1) * C;
            l0 = board.ox + p.x + c0 * C; r0x = board.ox + p.x + (c1 + 1) * C;
            if (tut) {
                var cp = HBArt.tray(B.pc[best], cs, C);                 // bản sao HÌNH khay (chỉ làm khuôn lỗ sáng)
                cp.setPosition(board.ox + p.x, board.oy + p.y);
                shapes.push(cp);
            }
        }
        var h = hand(board, 97);
        h._mk = 'guide.hand';
        // bé (claw): ngón tay chạm mép dưới-phải thân bé, không che mặt bé; khay: giữa ngăn đầu
        if (k === 'claw') h.setPosition(x + C * 0.2, y - C * 0.22); else h.setPosition(x + 10, y);
        h.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.3, h._sx * 0.85), cc.scaleTo(0.3, h._sx))));
        var g = { kind: 'tray', k: k, nodes: [h], bo: !!tut, tx: x, ty: y, target: best, hole: [l0, bot, r0x, top] };
        if (tut && HBText.BO_TUT && HBText.BO_TUT[k]) {
            if (board._armTip) { board._armTip.removeFromParent(true); board._armTip = null; }     // bóng thoại thay dải chữ nhắc
            g.nodes.push(spot(board, shapes, 90));
            // dưới đích nếu bóng (cao ~330) còn trên kệ, không thì trên đích
            var below = bot - 8 - 340 >= board.botY + 8;
            var bu = bubble(board, cx, below ? bot - 8 : top + 8, HBText.BO_TUT[k][1], below ? 'down' : 'up');
            for (i = 0; i < bu.nodes.length; i++) g.nodes.push(bu.nodes[i]);
            g.bubble = bu.box;
        }
        board.guide = g;
        if (board._log) board._log.push('guide:target:' + k + (tut ? ':tut' : ''));
    }

    /**
     * Lần đầu có vật sự kiện trên bàn (gốc màn 13 "Collect fluffy balls to get Weekly Items and rewards!"): màn tối, SOI bé mang
     * vật (vẽ lại bé + vật trên lớp tối, không làm sáng phần khác), bóng thoại kem đuôi trên chỉ vào bé, "Tap to Continue".
     */
    function itemsTip(board, str) {
        var tgt = null, i;
        for (i = 0; i < board.cats.length; i++) if (board.cats[i] && board.cats[i]._item) { tgt = board.cats[i]; break; }
        if (!tgt) return;
        spotTip(board, tgt, function () {
            // bản sao bé + vật trên lớp tối (vị trí, cỡ y hệt)
            var cp = HBAnim.makeChick(tgt._color, tgt._w);
            HBAnim.startIdle(cp);
            var it = tgt._item;
            if (it) {
                var ci = HBArt.spriteW('event', board.evTheme + '_badge_on_chick', 10);
                ci.setScale(it.getScaleX(), it.getScaleY());
                ci.setPosition(it.getPosition());
                cp._body.addChild(ci, 3);
            }
            return cp;
        }, str);
    }
    /**
     * Soi một vật trên bàn (đợt 3 dùng chung: vật sự kiện, pinata màn 31): màn tối, vẽ lại vật trên lớp tối (copy() trả node cùng
     * cỡ, đặt ở vị trí tgt), vòng chạm nhấp nháy, bóng thoại kem đuôi trên chỉ vào vật, "Tap to Continue".
     */
    function spotTip(board, tgt, copy, str) {
        var C = board.C, HH = board.HH;
        var p = new HBUi.Pop(board, 0, 0, { panel: false, dim: 160, closable: true }), bx0 = 540, by0 = p.box.getPositionY();   // tâm box thật (Pop.clearBanner có thể dời box)
        var cx = board.ox + tgt.getPositionX(), cy = board.oy + tgt.getPositionY();
        var cp = copy();
        cp.setPosition(cx - bx0, cy - by0);
        p.box.addChild(cp, 2);
        cp._noStagger = true;
        if (HBArt.has('guide', 'tap_ring')) {
            var rg = HBArt.spriteW('guide', 'tap_ring', C * 1.25);
            rg.setPosition(cx - bx0, cy - by0 + C * 0.4);
            p.box.addChild(rg, 1);
            rg._noStagger = true;
            var rk = rg._sx || 1;
            rg.runAction(cc.repeatForever(cc.sequence(cc.spawn(cc.scaleTo(0.6, rk * 1.15), cc.fadeTo(0.6, 120)),
                                                      cc.spawn(cc.scaleTo(0.6, rk), cc.fadeTo(0.6, 255)))));
        }
        // bóng thoại: đuôi trên (tâm ngang ảnh) chỉ vào đầu bé; thân ở dưới bé, kẹp trong màn
        var bw = 640, bi = HBArt.info('guide', 'bubble_tail_top'), bb = bi && bi.bbox ? bi.bbox : [0, 0, 636, 351];
        var bub = HBArt.spriteW('guide', 'bubble_tail_top', bw * (bi ? bi.w / (bb[2] - bb[0]) : 1)), k = bub._sy || 1;
        var bh = (bb[3] - bb[1]) * k, tipY = cy - C * 0.15, bxC = Math.max(16 + bw / 2, Math.min(1064 - bw / 2, cx)), f;
        var bi2 = HBArt.info('guide', 'bubble_tail_bl');
        if (tipY - bh < board.botY && bi2) {
            // vật ở sát đáy bàn (pinata hàng dưới): bóng ở TRÊN vật, đuôi dưới-trái (bubble_tail_bl, đỉnh đuôi nguồn (84, 326)) chỉ
            // xuống đỉnh vật; sát mép phải thì lật ngang (đuôi dưới-phải)
            var b2 = bi2.bbox || [0, 0, bi2.w, bi2.h];
            bub = HBArt.spriteW('guide', 'bubble_tail_bl', bw * bi2.w / (b2[2] - b2[0]));
            k = bub._sy || 1;
            var flip = cx + (b2[2] - 84) * k > 1064, sg = flip ? -1 : 1, top = cy + C * 0.95;
            f = HBArt.faceOff('guide', 'bubble_tail_bl', bub);
            f.x *= sg;
            bub.setPosition(cx + sg * (bi2.w / 2 - 84) * k - bx0, top + (326 - bi2.h / 2) * k - by0);
            if (flip) bub.setScaleX(-bub._sx);
        } else {
            if (tipY - bh < board.botY) tipY = board.botY + bh;
            HBArt.atBBox(bub, bxC - bx0, tipY - bh / 2 - by0, 'guide', 'bubble_tail_top');
            f = HBArt.faceOff('guide', 'bubble_tail_top', bub);
        }
        p.box.addChild(bub, 3);
        var lb = HBArt.label(str, 40, { plain: true, wrap: f.w * 0.86 });
        lb.setPosition(bub.getPositionX() + f.x, bub.getPositionY() + f.y);
        p.box.addChild(lb, 4);
        var tc = HBArt.label(HBText.TAP_CONTINUE, HBArt.capSize(34));
        tc.setPosition(0, (board._tapContY ? board._tapContY() : board.botY - 60) - by0);   // ván gỗ dưới icon booster (⚪8)
        p.box.addChild(tc, 4);
        tc.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.6, 110), cc.fadeTo(0.6, 255))));
        p.tapAnywhere(function () { p.closeFx(); });
        p.open();
    }

    /**
     * Đang cầm booster (anh 24/11 "khi sử dụng item nên cho tối những thành phần còn lại"): màn tối (z 84 - dưới dải chữ nhắc z 85)
     * TRỪ đích dùng được: nam châm / súng thu -> mọi khay dùng được (khuôn = bản sao HÌNH khay), kẹp -> mọi bé kẹp được + gà đầu
     * chuồng kẹp được (khuôn = bản sao HÌNH gà, không khoét ô vuông). Nút booster: HBBoard nhấc lên trên lớp tối (anh "cho button
     * booster sáng là đc rồi, nhìn ô sáng bao quanh xấu quá"). Lần đầu (bóng thoại hướng dẫn, guide.bo) đã có lớp tối riêng.
     */
    function silCopy(board, sp, grow) {
        var par = sp.getParent();
        if (!par || !sp._ag || !sp._an) return null;
        var q = sp.getPosition(), p0 = board.stage.convertToNodeSpace(par.convertToWorldSpace(q));
        var p1 = board.stage.convertToNodeSpace(par.convertToWorldSpace(cc.p(q.x + 100, q.y))), f = (p1.x - p0.x) / 100;
        var cp = HBArt.sprite(sp._ag, sp._an), ap = sp.getAnchorPoint();
        cp.setAnchorPoint(ap.x, ap.y);
        cp.setScale(sp.getScaleX() * f * grow, sp.getScaleY() * f * grow);
        cp.setPosition(p0.x, p0.y);
        return cp;
    }
    function armDim(board, s) {
        var B = board.B, C = board.C, k = s.k, shapes = [], i, cp;
        if (k === 'claw') {
            for (i = 0; i < B.C; i++) {
                var ct = board.cats[i];
                if (!ct || !ct._sp || !HBBoost.canClaw(B, i)) continue;
                if ((cp = silCopy(board, ct._sp, 1.06))) shapes.push(cp);
            }
            for (i = 0; i < (board.coops || []).length; i++) {
                var co = board.coops[i];
                if (!co || !co.peek || !HBBoost.canClawDisp(B, i)) continue;
                if ((cp = silCopy(board, co.peek, 1.06))) shapes.push(cp);
            }
        } else {
            for (i = 0; i < B.P; i++) {
                if (B.rem[i] || !board.trays[i] || !(k === 'shrinker' ? HBBoost.canShrink(B, i, board.level) : HBBoost.canMagnet(B, i))) continue;
                var p = board._trayPos(i);
                cp = HBArt.tray(B.pc[i], B.cells[i], C);
                cp.setPosition(board.ox + p.x, board.oy + p.y);
                shapes.push(cp);
            }
        }
        if (!shapes.length) return null;
        var d = spot(board, shapes, 84);
        d._mk = 'game.armDim';
        return d;
    }
    /** Bỏ lớp tối cầm booster: mờ dần rồi gỡ (hoạt cảnh booster chạy trên bàn sáng). */
    function armUndim(d) {
        if (!d || !cc.sys.isObjectValid(d)) return;
        var ch = d.getChildren(), i;
        for (i = 0; i < ch.length; i++) { ch[i].stopAllActions(); ch[i].runAction(cc.fadeTo(0.2, 0)); }
        d.runAction(cc.sequence(cc.delayTime(0.22), cc.removeSelf(true)));
    }
    return { dragTutorial: dragTutorial, touched: touched, boosterSlot: boosterSlot, armed: armed, clear: clear, itemsTip: itemsTip,
             spotTip: spotTip, spot: spot, bubble: bubble, armDim: armDim, armUndim: armUndim };
})();
