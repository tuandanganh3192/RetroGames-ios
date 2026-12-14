// FILE: src/jsGames/SweetDash/SDIdle.js
/**
 * CHUYỂN ĐỘNG ĐỨNG CHỜ MƯỢT cho hero / thú ngoài ván (sảnh, bục HEROES / PETS / READY / DAILY ...) — Gummy Rush (SweetDash). 02/12.
 *
 * Vì sao: khung skin là tranh Codex vẽ RỜI từng tư thế. Đổi idle1 / 2 / 3 ở 5 hình/s thì thân "nhảy" (cao lệch tới 10 px, chi tiết
 * mũ / bóng sáng đổi từng khung — đo: lệch trung bình sau khi căn 69-75 / kênh, thú 54-142), nhìn giật. Game gốc ở sảnh dùng MỘT hình
 * + chớp mắt (layout c_shop_character: sprite tĩnh + miếng mắt bật / tắt), mượt vì không có tranh nào thay nhau.
 * => Giữ MỘT khung và tạo sống động bằng biến đổi NỘI SUY MỖI KHUNG HÌNH (60 hình/s): thở (co giãn quanh chân), chớp mắt (miếng mắt
 * có sẵn), cử chỉ định kỳ (nhún lấy đà -> bật nhẹ -> đáp -> giơ tay vẫy, đổi sang tư thế vẫy ĐÚNG lúc nén sâu nhất nên không thấy cắt
 * hình), thú lơ lửng (nhấp nhô sin + nghiêng + co giãn theo nhịp bay). Không đổi tranh liên tục.
 *
 *   var I = SDIdle.hero(sp, { base: k, h: caoDv, idle: 'gummy_lb_idle1', wave: 'gummy_lb_wave2', eyes: spMat, set: SDSkins.setFrame })
 *   o.wave2 (tuỳ chọn) = khung vẫy thứ hai: giữa cử chỉ đổi o.wave <-> o.wave2 theo chiều lắc (tay vẫy qua lại)
 *   I.step(dt) mỗi khung; I.poke() = cử chỉ ngay; I.pop() / J.pop() = phồng nảy (lên cấp); I.base(k) = đổi hệ số phóng gốc; I.y0 = y nền của sprite (nhún tính từ đây)
 *   o.fx(khung) (tuỳ chọn) = tâm chân - neo, px khung -> x nền là chỗ tâm chân, không phải neo (bục HEROES / PETS)
 *   var J = SDIdle.pet(sp, { base: k, h: caoDv, x: x, y: y }) ; J.step(dt) ; J.happy() = lộn một vòng ; J.at(x, y) = đổi chỗ
 * Hàm thuần (harness node gọi được): SDIdle.heroPose(t, g) / SDIdle.petPose(t, hp) trả số, không đụng cocos.
 */
var SDIdle = (function () {
    var TAU = Math.PI * 2;
    // bù nhún khung chạy (px khung, + = nâng): thân gần phẳng như game gốc (đầu lệch ±0,7 %). Sinh: tools/sd/run_bob.py
    /*GEN-RUNDY (tools/sd/run_bob.py)*/ var RUN_DY = {"choco_run1":-5.4,"choco_run2":2.1,"choco_run3":-5.3,"choco_run4":7.1,"choco_run5":1.8,"choco_run6":-1.5,"choco_run7":-2.3,"choco_run8":3.5,"m_run1":-4.2,"m_run2":5.4,"m_run3":-4.1,"m_run4":3.2,"m_run5":-2.0,"m_run6":4.4,"m_run7":-5.0,"m_run8":2.2,"soda_run1":-1.8,"soda_run2":-1.0,"soda_run3":-0.9,"soda_run4":3.0,"soda_run5":-2.1,"soda_run6":-1.6,"soda_run7":0.0,"soda_run8":4.3}; /*END-GEN-RUNDY*/
    var BREATH = 2.4;          // chu kỳ thở (s)
    var BREATH_Y = 0.009;      // thở: NÉN dọc tối đa 1,8 % (chỉ nén, không vươn cao hơn khung gốc — không chạm logo), ngang nở một nửa
    var GEST = 1.45;           // cử chỉ: tổng thời gian (s)
    var GEST_GAP = [6, 9];     // khoảng giữa hai cử chỉ (s)
    var BLINK = 0.12, BLINK_GAP = [2.4, 4.6];
    var HOVER = 1.8, HOVER_A = 0.035, TILT = 3;   // thú: chu kỳ nhấp nhô (s), biên độ (x cao thú), nghiêng (độ)

    function rnd(a) { return a[0] + Math.random() * (a[1] - a[0]); }
    function ease(p) { p = Math.max(0, Math.min(1, p)); return p * p * (3 - 2 * p); }   // smoothstep

    // Cử chỉ (nhún lấy đà -> bật nhẹ -> đáp -> vẫy -> về đứng): khoá [t, nén dọc, nở ngang, nhô (x cao hero)], nội suy Catmull-Rom
    // (đường cong liên tục cả vị trí lẫn vận tốc — không khựng giữa các khoá). Đổi tranh đứng <-> vẫy ĐÚNG ở hai đáy nén (0,14 s và
    // 1,37 s) nên mắt không thấy cắt hình. Lắc vẫy (xoay quanh chân) có bao hình sin về 0 ở hai đầu.
    var KEYS = [[0, 1, 1, 0], [0.14, 0.93, 1.045, 0], [0.3, 1.045, 0.975, 0.034], [0.4, 1.0, 1.0, 0.055], [0.52, 1.015, 0.99, 0.004],
                [0.6, 0.95, 1.035, 0], [0.74, 1, 1, 0], [1.3, 1, 1, 0], [1.37, 0.965, 1.025, 0], [1.45, 1, 1, 0]];
    var SWAP_IN = 0.14, SWAP_OUT = 1.37, SWAY = [0.74, 1.3];

    function keyAt(g, c) {
        var n = KEYS.length, i = 0;
        if (g <= KEYS[0][0]) return KEYS[0][c];
        if (g >= KEYS[n - 1][0]) return KEYS[n - 1][c];
        while (i < n - 2 && g > KEYS[i + 1][0]) i++;
        var k0 = KEYS[Math.max(0, i - 1)], k1 = KEYS[i], k2 = KEYS[i + 1], k3 = KEYS[Math.min(n - 1, i + 2)];
        var h = k2[0] - k1[0], u = (g - k1[0]) / h;
        // tiếp tuyến Catmull-Rom theo thời gian thật (khoá không đều), đầu / cuối = 0
        var m1 = i === 0 ? 0 : (k2[c] - k0[c]) / (k2[0] - k0[0]) * h;
        var m2 = i + 2 >= n ? 0 : (k3[c] - k1[c]) / (k3[0] - k1[0]) * h;
        var u2 = u * u, u3 = u2 * u;
        return (2 * u3 - 3 * u2 + 1) * k1[c] + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * k2[c] + (u3 - u2) * m2;
    }

    /** Tư thế hero ở thời điểm t (s, đồng hồ thở) và g (s trong cử chỉ; < 0 = không cử chỉ).
     *  Trả { sx, sy, dy (x cao hero), rot (độ), wave (true = khung vẫy) }. */
    function heroPose(t, g) {
        var b = Math.sin(TAU * t / BREATH), sy = 1 - BREATH_Y * (1 - b), sx = 1 + BREATH_Y * 0.5 * (1 - b), dy = 0, rot = 0, wave = false;
        if (g >= 0 && g < GEST) {
            sy *= keyAt(g, 1); sx *= keyAt(g, 2); dy = Math.max(0, keyAt(g, 3));
            wave = g >= SWAP_IN && g < SWAP_OUT;
            if (g > SWAY[0] && g < SWAY[1]) {
                var q = (g - SWAY[0]) / (SWAY[1] - SWAY[0]);
                rot = 2.6 * Math.sin(TAU * 1.5 * q) * Math.sin(Math.PI * q);
            }
        }
        return { sx: sx, sy: sy, dy: dy, rot: rot, wave: wave };
    }

    /** Tư thế thú ở thời điểm t; hp = s trong lượt "vui" (< 0 = không). Trả { dy (x cao thú), rot (độ), sx, sy }. */
    function petPose(t, hp) {
        var a = TAU * t / HOVER, s = Math.sin(a);
        var dy = HOVER_A * s, rot = -TILT * Math.cos(a), k = 0.018 * Math.cos(a);   // lên: hơi giãn dọc; xuống: hơi nén
        var sx = 1 - k * 0.6, sy = 1 + k;
        if (hp >= 0 && hp < 0.75) {               // vui: bật lên + lộn một vòng mềm
            var q = hp / 0.75, e = ease(q);
            dy += 0.22 * Math.sin(Math.PI * q);
            rot += 360 * e;
        }
        return { dy: dy, rot: rot, sx: sx, sy: sy };
    }

    /** Phồng nảy (lên cấp / vừa mua): hệ số co giãn [sx, sy] ở p giây trong lượt (POP s): phồng nhanh -> nén nhẹ -> về 1. */
    var POP = 0.55;
    function popK(p) {
        if (!(p >= 0) || p >= POP) return [1, 1];
        var q = p / POP, a = Math.sin(Math.PI * Math.min(1, q / 0.55)) * (q < 0.55 ? 1 : 0), b = q >= 0.55 ? Math.sin(Math.PI * (q - 0.55) / 0.45) : 0;
        return [1 + 0.10 * a - 0.03 * b, 1 + 0.13 * a - 0.05 * b];
    }

    function hero(sp, o) {
        var S = { t: Math.random() * BREATH, g: -1, p: -1, next: o.first !== undefined ? o.first : rnd(GEST_GAP), blink: rnd(BLINK_GAP), cur: null,
                  k: o.base || 1, h: o.h || 100, y0: sp.getPositionY(), x0: sp.getPositionX() };
        function frame(name) {
            if (name === S.cur) return;
            var e = o.set(sp, name);
            if (e) { S.cur = name; S.e = e; }
        }
        frame(o.idle);
        var api = {
            step: function (dt) {
                dt = Math.min(dt, 0.1);
                S.t += dt;
                if (S.g >= 0) { S.g += dt; if (S.g >= GEST) { S.g = -1; S.next = rnd(GEST_GAP); } }
                else { S.next -= dt; if (S.next <= 0) S.g = 0; }
                var P = heroPose(S.t, S.g), e = S.e || 1;
                if (S.p >= 0) { S.p += dt; var pk = popK(S.p); P.sx *= pk[0]; P.sy *= pk[1]; if (S.p >= POP) S.p = -1; }
                // trần: phần nhô lên trên đỉnh khung gốc (giãn dọc + bật) không vượt o.room đv (vd khoảng trống dưới logo)
                if (o.room !== undefined) {
                    var up = (o.top || 0) * (P.sy - 1) + P.dy * S.h, room = Math.max(0, o.room);
                    if (up > room) { var f = room / up; P.dy *= f; if (P.sy > 1) P.sy = 1 + (P.sy - 1) * f; }
                }
                // vẫy: o.wave (khung nghiêng phải) <-> o.wave2 (nghiêng trái) theo chiều lắc (09/12 anh: "ít frame nên giật") — đổi ở
                // vạch lắc ±0,5 độ (có trễ) nên tay đổi hướng đúng lúc thân lắc theo
                var wf = o.wave;
                if (P.wave && o.wave2) {
                    if (P.rot < -0.5) S.wv = 2; else if (P.rot > 0.5 || S.wv === undefined) S.wv = 1;
                    wf = S.wv === 2 ? o.wave2 : o.wave;
                } else S.wv = undefined;
                frame(P.wave && o.wave ? wf : o.idle);
                e = S.e || 1;
                sp.setScale(S.k * e * P.sx, S.k * e * P.sy);
                // o.fx(khung) = tâm chân - neo (px khung): x0 là chỗ TÂM CHÂN (bục HEROES / PETS — chân đứng giữa mặt bục mọi khung)
                sp.setPosition(S.x0 - (o.fx ? o.fx(S.cur) * S.k * e * P.sx : 0), S.y0 + P.dy * S.h);
                sp.setRotation(P.rot);
                // chớp mắt: chỉ trên khung đứng (miếng mắt đo theo khung idle), không chớp giữa cử chỉ
                if (o.eyes) {
                    var bl = false;
                    if (S.g < 0) {
                        S.blink -= dt;
                        if (S.blink <= 0) S.blink = rnd(BLINK_GAP);
                        bl = S.blink < BLINK && S.cur === o.idle;
                    }
                    if (bl !== S.bl) { S.bl = bl; o.eyes.setVisible(bl); }
                }
            },
            poke: function () { if (S.g < 0 || S.g > 1.3) S.g = 0; },
            pop: function () { S.p = 0; },
            base: function (k) { S.k = k; },
            at: function (x, y) { S.x0 = x; S.y0 = y; },
            busy: function () { return S.g >= 0; },
            _S: S
        };
        return api;
    }

    function pet(sp, o) {
        var S = { t: Math.random() * HOVER, hp: -1, p: -1, k: o.base || 1, h: o.h || 50, x: o.x || 0, y: o.y || 0 };
        return {
            step: function (dt) {
                dt = Math.min(dt, 0.1);
                S.t += dt;
                if (S.hp >= 0) { S.hp += dt; if (S.hp >= 0.75) S.hp = -1; }
                var P = petPose(S.t, S.hp);
                if (S.p >= 0) { S.p += dt; var pk = popK(S.p); P.sx *= pk[0]; P.sy *= pk[1]; if (S.p >= POP) S.p = -1; }
                sp.setPosition(S.x, S.y + P.dy * S.h);
                sp.setRotation(P.rot);
                sp.setScale(S.k * P.sx, S.k * P.sy);
            },
            happy: function () { if (S.hp < 0) S.hp = 0; },
            pop: function () { S.p = 0; },
            at: function (x, y) { S.x = x; S.y = y; },
            base: function (k) { S.k = k; },
            _S: S
        };
    }

    /** Phần hình nhô trên neo chân (đv) của khung f ở hệ số k (hộp nội dung SDSkins.box) — tính trần nhún (o.top / o.room). */
    function topOf(f, k) {
        var fs = SDArt.frameSize(SDArt.frame(f)), a = SDSkins.anchor(f), bx = SDSkins.box(f);
        if (!fs || !fs.h || !a) return 0;
        return ((bx ? fs.h - bx[1] : fs.h) - a[1] * fs.h) * k * (a[2] || 1);
    }

    return { hero: hero, pet: pet, topOf: topOf, heroPose: heroPose, petPose: petPose, popK: popK, POP: POP, GEST: GEST, BREATH: BREATH, HOVER: HOVER, RUN_DY: RUN_DY };
})();
