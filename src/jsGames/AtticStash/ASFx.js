// FILE: src/jsGames/AtticStash/ASFx.js
/**
 * Hiệu ứng dùng chung của Attic Stash (chỉ action trên sprite có sẵn — không vẽ hình bằng code).
 * Luật JSB: repeatForever luôn NGOÀI CÙNG; action tạo và runAction trong CÙNG khung (lệch pha thì delayTime nằm TRONG
 * vòng); node tự gỡ (removeSelf) thì chủ phải bỏ tham chiếu trong callFunc ngay trước đó.
 */
var ASFx = (function () {
    var TAG_LOOP = 9101, TAG_SHAKE = 9102;

    /** Bung vào: từ k*from lên k (easeBackOut) + hiện dần, sau `delay` giây. */
    function popIn(node, delay, from, k) {
        k = k === undefined ? (node._sx || 1) : k;
        node.setScale(k * (from || 0.6));
        node.setOpacity(0);
        node.runAction(cc.sequence(cc.delayTime(delay || 0),
            cc.spawn(cc.fadeIn(0.16), cc.scaleTo(0.32, k).easing(cc.easeBackOut()))));
    }

    /** Rơi từ trên xuống (dy px) rồi nén nhẹ khi chạm (không nảy bằng vị trí — bẫy easeBounceOut). */
    function dropIn(node, delay, dy) {
        var x = node.getPositionX(), y = node.getPositionY(), sx = node._sx || 1, sy = node._sy || 1;
        node.setPosition(x, y + (dy || 160));
        node.setOpacity(0);
        node.runAction(cc.sequence(cc.delayTime(delay || 0),
            cc.spawn(cc.fadeIn(0.12), cc.moveTo(0.3, cc.p(x, y)).easing(cc.easeIn(1.7))),
            cc.scaleTo(0.06, sx * 1.12, sy * 0.86), cc.scaleTo(0.1, sx, sy)));
    }

    /** Nén - giãn một nhịp (nhấn nút, hộp đóng, món đáp). */
    function squash(node, sx, sy) {
        sx = sx || node._sx || 1; sy = sy || node._sy || 1;
        node.runAction(cc.sequence(cc.scaleTo(0.06, sx * 1.14, sy * 0.86), cc.scaleTo(0.08, sx * 0.94, sy * 1.06),
            cc.scaleTo(0.08, sx, sy)));
    }

    /** Thở (phóng nhẹ lặp) — tag TAG_LOOP, stopLoop() trả về tỉ lệ gốc. */
    function breathe(node, amp, period, delay) {
        var sx = node._sx || 1, sy = node._sy || 1, p = (period || 1.2) * 0.5;
        var a = cc.repeatForever(cc.sequence(cc.delayTime(delay || 0), cc.scaleTo(p, sx * (1 + (amp || 0.05)), sy * (1 + (amp || 0.05))),
            cc.scaleTo(p, sx, sy)));
        a.setTag(TAG_LOOP);
        node.runAction(a);
    }

    /** Nhún lên xuống lặp (dy px, chu kỳ period) — moveBy hai chiều bằng nhau nên không trôi. */
    function bob(node, dy, period, delay) {
        var p = (period || 2) * 0.5;
        var a = cc.repeatForever(cc.sequence(cc.delayTime(delay || 0), cc.moveBy(p, cc.p(0, dy)).easing(cc.easeSineInOut()),
            cc.moveBy(p, cc.p(0, -dy)).easing(cc.easeSineInOut())));
        a.setTag(TAG_LOOP);
        node.runAction(a);
    }

    function stopLoop(node) {
        if (!node) return;
        node.stopActionByTag(TAG_LOOP);
        node.setScale(node._sx || 1, node._sy || 1);
    }

    /** Lắc (chạm món bị che): xoay quanh góc gốc `base` rồi về đúng `base`. */
    function shake(node, base) {
        node.stopActionByTag(TAG_SHAKE);
        var a = cc.sequence(cc.rotateTo(0.05, base + 7), cc.rotateTo(0.07, base - 6), cc.rotateTo(0.06, base + 4),
            cc.rotateTo(0.05, base - 2), cc.rotateTo(0.04, base));
        a.setTag(TAG_SHAKE);
        node.runAction(a);
    }

    /** Đếm số trên nhãn (label.setText) từ a tới b trong t giây, fmt(n) -> chuỗi. Action tạo + chạy cùng khung. */
    function countUp(label, a, b, t, fmt, delay) {
        var steps = Math.max(1, Math.min(24, Math.abs(b - a))), seq = [cc.delayTime(delay || 0)];
        fmt = fmt || function (n) { return ASText.num(n); };
        for (var i = 1; i <= steps; i++) {
            seq.push(cc.delayTime(t / steps));
            seq.push(cc.callFunc((function (v) { return function () { label.setText(fmt(v)); }; })(Math.round(a + (b - a) * i / steps))));
        }
        label.runAction(cc.sequence(seq));
    }

    /** Chữ nổi lên rồi mờ (toast) trên parent ở (x, y); owner._toast giữ tham chiếu để toast mới thay toast cũ. */
    function toast(owner, parent, str, x, y, z) {
        if (owner._toast && cc.sys.isObjectValid && cc.sys.isObjectValid(owner._toast) && owner._toast.getParent()) {
            owner._toast.removeFromParent(true);
        }
        owner._toast = null;
        var l = ASArt.label(str, 52, { edge: ASArt.BROWN });
        l.setPosition(x, y);
        parent.addChild(l, z || 900);
        owner._toast = l;
        popIn(l, 0, 0.7, 1);
        l.runAction(cc.sequence(cc.delayTime(0.35), cc.moveBy(0.9, cc.p(0, 60)), cc.fadeOut(0.3),
            cc.callFunc(function () { if (owner._toast === l) owner._toast = null; }), cc.removeSelf()));
        return l;
    }

    /** Xu bay: n đồng xu (ui/coin) từ (x0, y0) toả ra rồi bay về (x1, y1) trong parent; onEach mỗi đồng tới. */
    function coins(parent, x0, y0, x1, y1, n, onEach, z) {
        for (var i = 0; i < n; i++) {
            var c = ASArt.ui('coin', 64), ang = (i / n) * Math.PI * 2, r = 70 + (i % 3) * 25;
            c.setPosition(x0, y0);
            parent.addChild(c, z || 950);
            var mid = cc.p(x0 + Math.cos(ang) * r, y0 + Math.sin(ang) * r);
            c.runAction(cc.sequence(cc.delayTime(i * 0.04), cc.moveTo(0.22, mid).easing(cc.easeSineOut()), cc.delayTime(0.08),
                cc.spawn(cc.moveTo(0.42, cc.p(x1, y1)).easing(cc.easeSineIn()), cc.scaleTo(0.42, c._sx * 0.7)),
                cc.callFunc(function () { if (onEach) onEach(); }), cc.removeSelf()));
        }
    }

    /** Nổ nhỏ: n bản sao sprite `make()` toả ra từ (x, y), thu nhỏ + mờ (hộp đóng, thưởng). */
    function burst(parent, x, y, n, make, z, dist) {
        for (var i = 0; i < n; i++) {
            var s = make(), ang = (i / n) * Math.PI * 2 + 0.3, d = (dist || 90) * (0.7 + 0.3 * ((i * 7) % 5) / 4);
            s.setPosition(x, y);
            parent.addChild(s, z || 800);
            s.runAction(cc.sequence(cc.spawn(cc.moveBy(0.45, cc.p(Math.cos(ang) * d, Math.sin(ang) * d)).easing(cc.easeSineOut()),
                cc.scaleTo(0.45, (s._sx || 1) * 0.3), cc.fadeOut(0.45)), cc.removeSelf()));
        }
    }

    /** Loé một lần: sprite s (đã dựng, s._sx) ở (x, y) phóng từ k0 tới k1 lần cỡ, mờ dần trong t giây rồi tự gỡ. */
    function flash(parent, s, x, y, z, k0, k1, t, delay) {
        var k = s._sx || 1;
        s.setPosition(x, y);
        s.setScale(k * k0);
        parent.addChild(s, z || 800);
        s.runAction(cc.sequence(cc.delayTime(delay || 0),
            cc.spawn(cc.scaleTo(t, k * k1).easing(cc.easeSineOut()), cc.sequence(cc.delayTime(t * 0.4), cc.fadeOut(t * 0.6))),
            cc.removeSelf()));
        return s;
    }

    /** Mưa giấy màu: n sprite make() rơi từ dải trên (y0) xuống y1 trong khoảng x0..x1, xoay + mờ dần (thắng màn). */
    function rain(parent, make, n, x0, x1, y0, y1, z) {
        for (var i = 0; i < n; i++) {
            var s = make(), f = (i + 0.5) / n, x = x0 + (x1 - x0) * ((f * 7.31) % 1), d = 0.9 + 0.5 * ((i * 3) % 5) / 4;
            s.setPosition(x, y0 + 40 * ((i * 5) % 3));
            s.setRotation((i % 2 ? 1 : -1) * (10 + i * 9));
            parent.addChild(s, z || 850);
            s.setOpacity(0);
            s.runAction(cc.sequence(cc.delayTime(i * 0.06), cc.fadeIn(0.1),
                cc.spawn(cc.moveBy(d, cc.p((i % 2 ? 1 : -1) * 60, y1 - y0)).easing(cc.easeSineIn()), cc.rotateBy(d, (i % 2 ? 1 : -1) * 160),
                    cc.sequence(cc.delayTime(d * 0.6), cc.fadeOut(d * 0.4))),
                cc.removeSelf()));
        }
    }

    return { TAG_LOOP: TAG_LOOP, popIn: popIn, dropIn: dropIn, squash: squash, breathe: breathe, bob: bob, stopLoop: stopLoop,
             shake: shake, countUp: countUp, toast: toast, coins: coins, burst: burst, flash: flash, rain: rain };
})();
