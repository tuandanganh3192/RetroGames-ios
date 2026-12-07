// FILE: src/jsGames/MonsterHunter/MHUpgrade.js
/**
 * MHUpgrade — lên cấp, tiến hoá và tutorial lên cấp ở tab TEAM, theo LevelupPopupManager / EvolvePopupManager /
 * TutorialLevelupPopupManager gốc (mốc thời gian đọc từ Init/Update, đối chiếu video bản gốc 08/10/2026):
 *   levelUp(host, id, o)      LevelupPopup (tầng 2, tutorial tầng 3): trừ gem + kẹo, +1 cấp NGAY lúc mở rồi diễn: icon
 *                             rơi xuống 0,5 s, vòng kẹo đầy dần 1,2 s (Magical Ring: đếm 0 -> kẹo cấp CŨ trên kẹo cấp
 *                             MỚI như gốc, vòng không đầy hẳn), sfx_levelup, sao bung. Việc 11 (anh 09/11): cùng bộ nở
 *                             trứng / tiến hoá — "LV cũ >> LV mới" đếm lên, ô chỉ số cấp mới bung lần lượt + "+N" xanh,
 *                             "TAP TO CONTINUE". Chạm khi diễn xong: đóng rồi mở lại MonsterInfo tầng 0.
 *   evolve(host, id, o)       EvolvePopup (tầng 2): MHProfile.evolve ngay lúc mở; diễn ~8,9 s: icon rơi 0,8 s, rút kẹo 1,5 s
 *                             (Magic Drain; gốc rút ngược chiều kim, anh chốt 09/10 luôn chạy XUÔI — forwardArc), lóa vàng (Shiny Loop) che lúc đổi sang dạng mới, sfx_evolve, skill dạng mới bay
 *                             vào, sao bung + "Congrats...", kẹo dạng mới +1. Nhạc nền nhỏ 0,1 suốt lúc lóa, về 0,5.
 *                             Chạm khi diễn xong: MonsterInfo của dạng mới.
 *   tutorial(host, id, at, o) TutorialLevelupPopup tầng 2 (GAMEPLAY-RULES 9.3): chỉ quái đủ kẹo (node at) -> MonsterInfo
 *                             tầng 0 phía sau + "Leveling up requires gems..." -> gõ xong 1 s: tặng gem -> chỉ nút LEVEL UP
 *                             -> LevelupPopup tầng 3 -> chúc mừng -> gợi ý tiến hoá -> đóng. Cờ 'lvupTut' = GameEventFlag 3.
 * o = {onChange} chuyển cho MonsterInfo mở lại. Hiệu ứng CFXM4 (particle Unity) dựng lại bằng sprite + action trong FX.
 */
var MHUpgrade = (function () {
    var B = MHBattlePopups;
    var SCREEN_H = 1920;                    // GameTools.screenHeight (kẹp 16:9), px gốc
    /** GameTools.extendedScreenWidth (px gốc): bề ngang stage đang dựng (1080, rộng hơn khi camera FitHeight). */
    function screenW() { return MHLayout.hx() * 2; }
    var FXZ = 1000;                         // hiệu ứng spawn ở gốc cảnh, z = monster - 2: trước mọi thứ trong popup
    // đợt 14 (anh 09/11 icon skill đè ô vuông): tranh skill ở dải EVOLVE / nở trứng x1,5 (144 px) chạm viền dải -> khung vàng
    // mc_skframe x0,74 (mh_reskin _hatch_like mcSkFrame) đè lên, tranh = lòng khung 94 px + 4 px lấn dưới khung mỗi phía
    var SK_SS = [1.06, 1.06];

    function rnd(a, b) { return a + Math.random() * (b - a); }
    function oq(a) { return a.easing(cc.easeQuadraticActionOut()); }   // ease mặc định DOTween
    function seq(a) { return a.length === 1 ? a[0] : cc.sequence(a); }
    function fmt(s, v) { return String(s).replace(/\{(\d+)\}/g, function (m, k) { return v[+k] !== undefined ? v[+k] : m; }); }
    function open(host, key, o) {
        var p = new MHLayout.Popup(host, key, o);
        if (host.pushPopup) host.pushPopup(p);
        return p;
    }

    // ------------------------------------------------------------------ hạt
    /*
     * Hệ hạt Shuriken rút gọn, tự tính từng khung (một node giữ cả hệ, schedule mỗi khung — không tạo cc.p rác).
     * Số liệu chép từ ParticleSystem của prefab gốc (res effectprefab, đọc 08/10/2026), đổi 1 m Unity = 100 px.
     * Mọi renderer là cộng sáng (Mobile/Particles/Additive, CFX Additive Alpha8, CFX AB+Add): Unity cộng tex.rgb x màu
     * x (tex.a x alpha hạt). Ảnh cocos là alpha NHÂN SẴN và sprite nhân opacity vào màu đỉnh, nên blend đúng là
     * (ONE, ONE) — (SRC_ALPHA, ONE) nhân alpha hai lần, hạt mờ đi ~3 lần. Riêng Particles/Additive (Soft) (o.soft) là
     * Blend One OneMinusSrcColor: cộng dịu, trên nền sáng (quái màu cam) cộng ít hơn nhiều so với cộng thẳng.
     * o = {
     *   tex, burst (số hạt lúc delay), rate (hạt/s, hạt đầu ở delay + 1/rate như Unity), dur, delay, max (trần tổng hạt),
     *   loop (phát mãi tới khi gỡ node trả về), life: [a, b], size: [a, b] (px), speed: [a, b] (px/s, âm = bay vào tâm),
     *   r (cầu phát, px), shell (chỉ mặt cầu), box: [w, h] (hộp gốc phát theo trục Z nên không bay trên màn),
     *   vel: [vx, vy], vyR: [a, b] (thêm vy ngẫu nhiên mỗi hạt: Velocity over Lifetime "random between two constants"),
     *   vxR / vzR: [a, b] (như vyR cho trục x / z), limit (px/s: Limit Velocity over Lifetime dampen 1 — tốc 3D kẹp ở mức này),
 *   jitter (±px/s mỗi trục), acc: [ax, ay] (px/s², gravityModifier), rot (xoay đầu ngẫu nhiên),
     *   rotR (±độ), rotA: [a, b] (độ), spin: [a, b] (độ/s), stretch (lengthScale: kéo dài theo hướng bay, mép trái ảnh ở chỗ hạt;
     *   vstretch: hướng theo vận tốc thật thay vì hướng phát; vscale = Speed Scale, giây: dài thêm |v| x vscale, không theo
     *   sizeK), quad (billboard vuông: khung ảnh không vuông vẫn vẽ size x size),
     *   sizeK: [[t, v, inSlope, outSlope]...] (AnimationCurve Hermite; thiếu slope = nối thẳng), alphaK: [[t, a]...]
     *   (Gradient: nối thẳng), cols: ['#rrggbbaa'] hoặc hai màu (lấy ngẫu nhiên giữa), colK: [[t, '#rrggbb']...],
     *   thin (dựng 1/thin số hạt, alpha x thin — đỡ nặng máy), soft (blend Additive (Soft)), z,
     *   gz (globalZOrder từng hạt: đặt hệ trong nhóm globalZ của MHLayout — HomeLayout sảnh) }
     * Hướng phát 3D đều trên mặt cầu rồi chiếu xuống màn (camera trực giao): bán kính, vận tốc, độ dài hạt kéo dài
     * đều nhân sqrt(1 - z²).
     */
    function texWH(name) { var z = MHArt.size('fx/' + name); return [z.w || 64, z.h || 64]; }
    function hx(s) {
        s = String(s).replace('#', '');
        return [parseInt(s.substr(0, 2), 16), parseInt(s.substr(2, 2), 16), parseInt(s.substr(4, 2), 16),
                s.length >= 8 ? parseInt(s.substr(6, 2), 16) : 255];
    }
    /** AnimationCurve: khoá [t, v, inSlope, outSlope] nội suy Hermite; khoá thiếu slope thì đoạn đó nối thẳng. */
    function curve(k, f) {
        if (f <= k[0][0]) return k[0][1];
        for (var i = 1; i < k.length; i++) {
            if (f > k[i][0]) continue;
            var a = k[i - 1], b = k[i], d = b[0] - a[0], u = d > 0 ? (f - a[0]) / d : 1;
            if (a[3] === undefined || b[2] === undefined) return a[1] + (b[1] - a[1]) * u;
            var u2 = u * u, u3 = u2 * u;
            return (2 * u3 - 3 * u2 + 1) * a[1] + (u3 - 2 * u2 + u) * d * a[3] + (3 * u2 - 2 * u3) * b[1] + (u3 - u2) * d * b[2];
        }
        return k[k.length - 1][1];
    }
    /** Gradient: nối thẳng giữa các khoá, ngoài khoảng giữ khoá đầu/cuối (giá trị là số, hoặc màu [r, g, b]). */
    function grad(k, f, out) {
        var i = 1;
        while (i < k.length && f > k[i][0]) i++;
        var a = k[Math.max(0, i - 1)], b = k[Math.min(k.length - 1, i)], u = b[0] > a[0] ? Math.max(0, Math.min(1, (f - a[0]) / (b[0] - a[0]))) : 0;
        if (typeof a[1] === 'number') return a[1] + (b[1] - a[1]) * u;
        for (var j = 0; j < 3; j++) out[j] = a[1][j] + (b[1][j] - a[1][j]) * u;
        return out;
    }
    function spawn(n, x, y, o, sys) {
        var wh = texWH(o.tex), life = rnd(o.life[0], o.life[1]), size = rnd(o.size[0], o.size[1]);
        var cz = rnd(-1, 1), sxy = Math.sqrt(1 - cz * cz), ph = rnd(0, 2 * Math.PI), dx = sxy * Math.cos(ph), dy = sxy * Math.sin(ph);
        if (o.r) {
            var rr = o.shell ? o.r : o.r * Math.pow(Math.random(), 1 / 3);
            x += rr * dx; y += rr * dy;
        }
        if (o.box) { x += rnd(-o.box[0] / 2, o.box[0] / 2); y += rnd(-o.box[1] / 2, o.box[1] / 2); }
        var sp = o.speed ? rnd(o.speed[0], o.speed[1]) : 0, j = o.jitter || 0, k, vz = sp * cz + (o.vzR ? rnd(o.vzR[0], o.vzR[1]) : 0);
        var c = hx(o.cols[0]);
        if (o.cols.length > 1) { var c1 = hx(o.cols[1]), f = Math.random(); for (k = 0; k < 4; k++) c[k] = Math.round(c[k] + (c1[k] - c[k]) * f); }
        var s = MHFx.spr(o.tex), tx = s.getTexture && s.getTexture();
        if (s.setBlendFunc) {
            s.setBlendFunc(tx && tx.hasPremultipliedAlpha && tx.hasPremultipliedAlpha() ? cc.ONE : cc.SRC_ALPHA,
                           o.soft ? cc.ONE_MINUS_SRC_COLOR : cc.ONE);
        }
        var q = {
            s: s, age: 0, life: life, x: x, y: y, c: c, a: Math.min(255, c[3] * (o.thin || 1)),
            vx: sp * dx + (o.vel ? o.vel[0] : 0) + (o.vxR ? rnd(o.vxR[0], o.vxR[1]) : 0) + (j ? rnd(-j, j) : 0),
            vy: sp * dy + (o.vel ? o.vel[1] : 0) + (o.vyR ? rnd(o.vyR[0], o.vyR[1]) : 0) + (j ? rnd(-j, j) : 0),
            rot: 0, spin: o.spin ? rnd(o.spin[0], o.spin[1]) : 0, bx: 0, by: 0
        };
        if (o.limit) {
            var m3 = Math.sqrt(q.vx * q.vx + q.vy * q.vy + vz * vz);
            if (m3 > o.limit) { q.vx *= o.limit / m3; q.vy *= o.limit / m3; vz *= o.limit / m3; }
        }
        if (o.stretch && o.vstretch) {
            // hướng = vận tốc (đã chiếu xuống màn), độ dài nhân phần chiếu |v xy| / |v|
            var vxy = Math.sqrt(q.vx * q.vx + q.vy * q.vy), v3 = Math.sqrt(vxy * vxy + vz * vz);
            s.setAnchorPoint(0, 0.5);
            q.rot = -Math.atan2(q.vy, q.vx) * 180 / Math.PI;
            q.bx = size * o.stretch * (v3 > 0 ? vxy / v3 : 1) / wh[0]; q.by = size / wh[1];
        } else if (o.stretch) {
            // Stretched Billboard: trục x ảnh theo hướng bay (đã chiếu), mép trái ảnh (đầu sáng) ở chỗ hạt
            s.setAnchorPoint(0, 0.5);
            q.rot = -Math.atan2(dy, dx) * 180 / Math.PI;
            q.bx = size * o.stretch * sxy / wh[0]; q.by = size / wh[1];
            // Speed Scale: dài thêm |v| x vscale, phần này không theo cỡ hạt (sizeK) — step tính lại mỗi khung
            if (o.vscale) { q.size = size; q.vlen = Math.abs(sp) * o.vscale; q.sxy = sxy; q.w0 = wh[0]; }
        } else {
            q.bx = size / wh[0]; q.by = o.quad ? size / wh[1] : q.bx;
            if (o.rot) q.rot = rnd(0, 360);
            else if (o.rotR) q.rot = rnd(-o.rotR, o.rotR);
            else if (o.rotA) q.rot = -rnd(o.rotA[0], o.rotA[1]);   // startRotation [a, b] độ, Unity quay ngược chiều kim
        }
        if (!o.colK) s.setColor(cc.color(c[0], c[1], c[2]));
        n.addChild(s, 0);
        if (o.gz !== undefined) s.setGlobalZOrder(o.gz);
        sys.live.push(q);
        step(q, o, 0, sys);
    }
    function step(q, o, dt, sys) {
        q.age += dt;
        var f = Math.min(1, q.age / q.life), t = q.age, s = q.s;
        var k = o.sizeK ? curve(o.sizeK, f) : 1;
        if (q.vlen !== undefined) s.setScale((q.size * k * o.stretch + q.vlen) * q.sxy / q.w0, q.by * k);
        else s.setScale(q.bx * k, q.by * k);
        s.setOpacity(Math.max(0, Math.min(255, q.a * (o.alphaK ? grad(o.alphaK, f) : 1))));
        if (o.colK) { var cc3 = grad(sys.colK, f, sys.tmp); s.setColor(cc.color(cc3[0] * q.c[0] / 255, cc3[1] * q.c[1] / 255, cc3[2] * q.c[2] / 255)); }
        s.setPosition(q.x + q.vx * t + (o.acc ? o.acc[0] * t * t / 2 : 0), q.y + q.vy * t + (o.acc ? o.acc[1] * t * t / 2 : 0));
        s.setRotation(q.rot + q.spin * t);
    }
    /** Phát cả hệ ở (x, y) trong parent; trả node giữ hệ (gỡ node = dừng). Tự gỡ khi phát xong và hạt cuối tắt. */
    function system(parent, x, y, o) {
        var n = new cc.Node(), ts = [], i, th = o.thin || 1, d = o.delay || 0;
        parent.addChild(n, o.z || 0);
        for (i = 0; i < (o.burst || 0); i++) ts.push(d);
        if (o.rate && !o.loop) for (i = 1; i <= Math.floor(o.rate * (o.dur || 1) + 1e-6); i++) ts.push(d + i / o.rate);
        if (o.max && ts.length > o.max) ts.length = o.max;
        var kept = [];
        for (i = 0; i < ts.length; i += th) kept.push(ts[i]);
        var sys = { live: [], tmp: [0, 0, 0], colK: o.colK ? o.colK.map(function (e) { return [e[0], hx(e[1])]; }) : null };
        var t = 0, next = 0, loopAt = d + (o.loop ? 1 / o.rate : 0);
        n.schedule(function (dt) {
            if (sys.done) return;
            t += dt;
            for (var j = sys.live.length - 1; j >= 0; j--) {
                var q = sys.live[j];
                if (q.age + dt >= q.life) { q.s.removeFromParent(true); sys.live.splice(j, 1); continue; }
                step(q, o, dt, sys);
            }
            while (next < kept.length && kept[next] <= t) { spawn(n, x, y, o, sys); next++; }
            while (o.loop && loopAt <= t) { spawn(n, x, y, o, sys); loopAt += 1 / o.rate; }
            if (!o.loop && next >= kept.length && !sys.live.length) { sys.done = true; n.runAction(cc.removeSelf()); }
        }, 0);
        return n;
    }
    var STAR_K = [[0, 0.511, 0, 0], [0.3, 1, 0, 0], [1, 0.004, -0.044, -0.044]], STAR_A = [[0, 0], [0.1, 1], [0.3, 1], [1, 0]];
    var RING_K = [[0, 0.495, 1.518, 1.518], [0.5, 0.9, 0, 0], [1, 0.225, -2.205, -2.205]], MID_A = [[0, 0], [0.5, 1], [1, 0]];

    /** Hiệu ứng prefab gốc (res effectprefab) đặt ở tâm (x, y) trong node p — gốc spawn ở vị trí sprite monster. */
    var FX = {
        /** levelup_CFXM4 Magical Ring (almostFinishIncrementEffect, lúc bắt đầu đổ kẹo): sao A8 + sao bay ra + vòng aura. */
        magicalRing: function (p, x, y) {
            system(p, x, y, { tex: 'CFXM4_T_GlowStar A8', delay: 0.2, rate: 20, dur: 1, life: [0.6, 1], size: [50, 100], r: 300,
                              sizeK: RING_K, alphaK: MID_A, cols: ['#88cbe762', '#d680e962'], jitter: 10, z: FXZ + 1 });
            system(p, x, y, { tex: 'CFXM4_T_GlowStar A8', delay: 0.2, rate: 15, dur: 1, life: [0.6, 1], size: [10, 30], speed: [50, 50],
                              r: 120, sizeK: RING_K, alphaK: MID_A, cols: ['#88cbe7b4', '#d680e996'], jitter: 10, acc: [0, 98],
                              z: FXZ + 1 });
            system(p, x, y, { tex: 'CFXM4_T_AuraBubble', burst: 1, rate: 2.5, dur: 1, life: [1, 1], size: [400, 400], rot: true,
                              sizeK: [[0, 0.765, 0.522, 0.522], [1, 0.9, 0, 0]], alphaK: [[0, 0], [0.5, 0.45], [1, 0]],
                              cols: ['#d576ffb4', '#8ec8d4a2'], z: FXZ });
        },
        /**
         * evolve_CFXM4 Stars ring effect (sau lên cấp / cuối tiến hoá / trứng nở / mở khu bằng sao Challenge): 30 sao bung
         * 500 px/s + vòng aura nở tới 1000 px. z = z vẽ trong p (mặc định FXZ; BreedPopup gốc spawn ở icon - 1 m z nên phải
         * trên cả icon); gz = globalZOrder khi p nằm trong nhóm globalZ.
         */
        starsRing: function (p, x, y, z, gz) {
            z = z || FXZ;
            system(p, x, y, { tex: 'CFXM3_T_GlowStar', burst: 30, life: [0.8, 1], size: [100, 200], speed: [500, 500], r: 30, rot: true,
                              spin: [180, 270], sizeK: STAR_K, alphaK: STAR_A, cols: ['#ffe25d80'], z: z + 1, gz: gz });
            system(p, x, y, { tex: 'CFXM4_T_AuraBubble', delay: 0.05, burst: 1, life: [1, 1], size: [1000, 1000], rotR: 20,
                              sizeK: [[0, 0, 2, 2], [1, 1, 0, 0]], alphaK: [[0, 1], [1, 0]], cols: ['#ffffffc8'],
                              colK: [[0.06, '#f4ffb2'], [0.4, '#f1ff00']], z: z, gz: gz });
        },
        /**
         * unlockLevelEffect (SafariIslandBehavior.starEffectUnlockZone: mở khu bằng sao Challenge, spawn ở đảo - 2 m z):
         *   Sparkles (CFXM_T_Star): 15 hạt/s trong 1,2 s từ cầu 10 px bay ra 300-400 px/s, đời 0,6-1 s, 40-80 px, cỡ theo đời
         *     nhấp nhô quanh 1, hiện trong 20% đời đầu rồi tắt từ 73%, #e6ff00;
         *   Glow (Glow_01): MỘT hạt sau 1 s, đời 0,8 s, 900 px nở từ 0 tới 73% đời, hiện 20% đầu, tắt từ 87%, #fff800.
         */
        unlockZone: function (p, x, y, z, gz) {
            z = z || 0;
            system(p, x, y, { tex: 'CFXM_T_Star', rate: 15, dur: 1.2, life: [0.6, 1], size: [40, 80], speed: [300, 400], r: 10,
                              sizeK: [[0, 1, -0.8982, -0.8982], [0.322, 0.9281, 0, 0], [0.5176, 0.9821, 0.1222, 0.1222],
                                      [0.6725, 0.9233, 0.0516, 0.0516], [0.7952, 0.956, 0.3347, 0.3347], [1, 1, 0, 0]],
                              alphaK: [[0, 0], [0.2, 1], [0.73, 1], [1, 0]], cols: ['#e6ff00ff'], z: z + 1, gz: gz });
            system(p, x, y, { tex: 'Glow_01', delay: 1, burst: 1, life: [0.8, 0.8], size: [900, 900],
                              sizeK: [[0, 0, 0, 0], [0.7304, 1, 0, 0], [1, 1, 0, 0]], alphaK: [[0, 0], [0.2, 1], [0.87, 1], [1, 0]],
                              cols: ['#fff800ff'], z: z, gz: gz });
        },
        /** levelup_CFXM4 Stars LevelHighlight: 4 sao/s từ dải 397 x 40 px, bay lên 50 px/s, lặp tới khi gỡ node trả về. */
        levelHighlight: function (p, x, y) {
            return system(p, x, y, { tex: 'CFXM3_T_GlowStar', loop: true, rate: 4, life: [2, 3], size: [30, 60], box: [397, 40],
                                     vel: [0, 50], rot: true, spin: [180, 270], sizeK: STAR_K, alphaK: STAR_A, cols: ['#ffe25d80'],
                                     z: FXZ });
        },
        /** evolve_CFXM4 Magic Drain (preEvo_shinyEffect, lúc bắt đầu rút kẹo, 1,6 s): aura co lại, sao hút vào, tia toả ra. */
        magicDrain: function (p, x, y) {
            system(p, x, y, { tex: 'CFXM4_T_AuraBubble', rate: 2, dur: 1.6, life: [2, 2], size: [400, 400],
                              sizeK: [[0, 1, -1, -1], [1, 0, -1, -1]], alphaK: [[0, 0], [0.5, 0.63], [1, 0]], cols: ['#f9ff9058'],
                              z: FXZ });
            system(p, x, y, { tex: 'CFXM3_T_GlowStar', rate: 15, dur: 1.6, life: [1, 1], size: [40, 100], speed: [-100, -100], r: 250,
                              shell: true, rot: true, spin: [100, 250], sizeK: [[0, 1, 0, 0], [1, 0, -2, -2]], alphaK: MID_A,
                              cols: ['#adddff96'], z: FXZ + 1 });
            [[100, '#f4ff9072'], [140, '#fffc906f']].forEach(function (r) {
                system(p, x, y, { tex: 'CFXM2_T_FadedRay', rate: 4, dur: 1.6, life: [2, 2.5], size: [r[0], r[0]], stretch: 5,
                                  sizeK: [[0, 1, 0, 0], [1, 0.45, -1.052, -1.052]], alphaK: [[0, 0], [0.3, 1], [0.6, 1], [1, 0]],
                                  cols: [r[1]], z: FXZ });
            });
        },
        /**
         * evolve_CFXM4 Shiny Loop (evo_lightEffect, lúc rút kẹo xong): 200 tia/s, trần 210 tia sống (đời 2 s) -> 210 tia trong
         * 1,05 s đầu, dài 6 lần bề ngang (400-500 px, nở theo đời) — lóa kín màn; + sao vàng bung 450 px/s suốt 2 s.
         * Đủ 210 tia như gốc: dựng nửa số tia alpha gấp đôi thì tia tách rời, lóa không mịn bằng video gốc (so 08/10).
         * z = z vẽ trong p (mặc định FXZ; BreedPopup gốc spawn ở icon - 2 m z: lóa che cả trứng lẫn icon vừa hiện).
         */
        shinyLoop: function (p, x, y, z) {
            z = z || FXZ;
            system(p, x, y, { tex: 'CFXM_T_RayRounded', rate: 200, dur: 2, max: 210, life: [2, 2], size: [400, 500], stretch: 6,
                              sizeK: [[0, 0, 1.836, 1.836], [0.26, 0.478, 1.022, 1.022], [0.922, 0.616, 2.006, 2.006], [1, 1, 4.903, 4.903]],
                              alphaK: [[0, 0], [0.2, 1], [0.7, 1], [1, 0]], cols: ['#ffe07450'], z: z });
            system(p, x, y, { tex: 'CFXM3_T_GlowStar', rate: 20, dur: 2, life: [1, 3], size: [100, 200], speed: [450, 450], r: 30,
                              rot: true, spin: [180, 270], sizeK: STAR_K, alphaK: STAR_A, cols: ['#ffe25d80'], z: z + 1 });
        },
        /**
         * SkillBtnRecoverEffect (LevelDesignData.SkillButtonRecoverEffect: thẻ shop quái lúc HighlightNewItem, kẹo bay tới
         * icon BuyMonsterPopup): quầng CircleSoft vàng (vành sáng, giữa tối; Additive (Soft)) nở 0 -> 350 px trong 0,5 s
         * (hai nhát cách 0,1 s, mờ dần từ 40% đời)
         * + 2 x 15 sao (nhát 0 và 0,12 s) toả 200-400 px/s, đẩy lên 100-200 px/s, rơi theo trọng lực 981 px/s². z tuỳ chỗ đặt.
         */
        /**
         * SkillBtnClickedEffect (LevelDesignData.SkillButtonClickedDefaultEffect: MemberObjectManager.TurnOnSkillBtnClickedEffect
         * ở nút skill lúc kích hoạt skill — ActiveSkillRoutine..ctor — và lúc Skill30 cho gem), cả ba hệ không bay (trừ tia),
         * Mobile/Particles/Additive:
         *   gốc Hit_01: 2 hạt, đời 0,3 s, 300 px, màu ngẫu nhiên vàng #fbff00 .. trắng, alpha 1 tới 30% đời rồi tắt;
         *   Glow (Glow_01): 1 hạt, đời 0,5 s, 300 px, cam #ff7800, alpha 1 -> 0;
         *   Ray (Ray_03 hàng 1, Stretched Billboard Length Scale 3, Speed Scale 2): 12 tia từ mặt cầu 40 px bay ra 100 px/s,
         *   đời 0,3 s, 40-100 px, alpha 1 -> 0.
         */
        clicked: function (p, x, y, z) {
            z = z || 0;
            system(p, x, y, { tex: 'Glow_01', burst: 1, life: [0.5, 0.5], size: [300, 300],
                              sizeK: [[0, 0, 3.0517, 7.3653], [0.1531, 1, 0.0639, 0.0639], [1, 0.5269, -1.1457, -1.1457]],
                              alphaK: [[0, 1], [1, 0]], cols: ['#ff7800ff'], z: z });
            system(p, x, y, { tex: 'Hit_01', burst: 2, life: [0.3, 0.3], size: [300, 300],
                              sizeK: [[0, 0, 8.2753, 8.2753], [0.129, 0.5497, 0.7851, 0.7851], [1, 1, 0.2768, 0.2768]],
                              alphaK: [[0, 1], [0.3, 1], [1, 0]], cols: ['#fbff00ff', '#ffffffff'], z: z + 1 });
            system(p, x, y, { tex: 'Ray_03_r1', burst: 12, life: [0.3, 0.3], size: [40, 100], speed: [100, 100], r: 40, shell: true,
                              stretch: 3, vscale: 2,
                              sizeK: [[0, 0, 2.3218, 13.1225], [0.0383, 0.5032, 13.1225, 0.4225], [1, 1, 0.5166, 0]],
                              alphaK: [[0, 1], [1, 0]], cols: ['#ffffffff'], z: z + 2 });
        },
        recover: function (p, x, y, z) {
            z = z || 0;
            [0, 0.1].forEach(function (d) {
                system(p, x, y, { tex: 'CFXM3_T_CircleSoft', delay: d, burst: 1, life: [0.5, 0.5], size: [350, 350], soft: true,
                                  sizeK: [[0, 0, 1, 1], [1, 1, 1, 1]], alphaK: [[0, 1], [0.4, 1], [1, 0]], cols: ['#ffda3160'], z: z });
            });
            [0, 0.12].forEach(function (d) {
                system(p, x, y, { tex: 'CFXM3_T_GlowStar', delay: d, burst: 15, life: [0.2, 0.6], size: [20, 60], speed: [200, 400],
                                  r: 20, rot: true, spin: [300, 500], vyR: [100, 200], acc: [0, -981],
                                  sizeK: [[0, 1, 0, 0], [1, 0, -2, -2]], alphaK: [[0, 0], [0.2, 1], [1, 0]], cols: ['#ffe691c8'],
                                  z: z + 1 });
            });
        },
        /**
         * openReward_CFXM4 SmokePuff (RewardBallManager.smokeEffect, lúc mở bóng thưởng, con của bóng ở tâm): 3 cụm khói
         * (Mobile/Particles/Additive) toả 500 px/s từ cầu 1 px, sống 0,3-0,5 s, 200 px phình 0,5 -> 1 (20% đời) rồi co còn
         * 0,25, xoay đầu 0-80 độ + quay 100-150 độ/s, #ffffff5a hiện ra trong 30% đời đầu rồi tắt dần.
         */
        smoke: function (p, x, y, z) {
            system(p, x, y, { tex: 'CFXM3_T_SmokePuff', burst: 3, life: [0.3, 0.5], size: [200, 200], speed: [500, 500], r: 1,
                              rotA: [0, 80], spin: [100, 150],
                              sizeK: [[0, 0.5, 2.5, 2.5], [0.2, 1, 0.781, 0.781], [1, 0.25, -0.938, -0.938]],
                              alphaK: [[0, 0], [0.3, 1], [1, 0]], cols: ['#ffffff5a'], z: z || 0 });
        },
        /**
         * EggRespawnEffect (BreedTabManager.Update, trứng mới hiện khi đang ở tab Breed; 1 m trên tâm trứng), cả ba hệ tốc
         * đầu 0, chỉ có Velocity over Lifetime (thế giới) và Mobile/Particles/Additive:
         *   Glow (Glow_01): 8 hạt lúc 0 + 8 lúc 0,1; đời 0,5-1; 125-250 px; xoay đầu ngẫu nhiên; v x ±25, y 25-250, z ±25 px/s,
         *     kẹp 250 px/s; cỡ theo đời phình 0,486 -> 1 (6% đời) giữ tới 49% rồi về 0; alpha 1 tới 90% rồi tắt; #7dff64c8.
         *   Ray (Ray_03 hàng 1): 8 / 6 / 4 hạt lúc 0 / 0,1 / 0,2; nửa cầu đặc bán kính 200 px; đời 0,5-1; 50-125 px; bay lên
         *     500-1000 px/s; Stretched Billboard dài 6 lần, theo hướng bay; cỡ 0,17 -> 1; alpha 1 tới 70%; #ffffb9af.
         *   Sparkles (Sparkles_01 hàng 0): 10 / 20 / 5 hạt lúc 0 / 0,1 / 0,2; mặt nửa cầu bán kính 125 px; đời 0,5-1,5;
         *     25-75 px; bay lên 50-750 px/s kẹp 500; xoay đầu + quay ±180 độ/s; cỡ 1 -> 0,041; alpha 1 tới 60%; #ffffb9ff.
         */
        eggRespawn: function (p, x, y, z) {
            z = z || 0;
            [[0, 8], [0.1, 8]].forEach(function (b) {
                system(p, x, y, { tex: 'Glow_01', delay: b[0], burst: b[1], life: [0.5, 1], size: [125, 250], rot: true,
                                  vxR: [-25, 25], vyR: [25, 250], vzR: [-25, 25], limit: 250,
                                  sizeK: [[0, 0.486, 14.112, 14.112], [0.061, 1, 0, 0], [0.489, 1, 0, 0], [1, 0, -4.649, -4.649]],
                                  alphaK: [[0, 1], [0.9, 1], [1, 0]], cols: ['#7dff64c8'], z: z });
            });
            [[0, 8], [0.1, 6], [0.2, 4]].forEach(function (b) {
                system(p, x, y, { tex: 'Ray_03_r1', delay: b[0], burst: b[1], life: [0.5, 1], size: [50, 125], r: 200,
                                  vyR: [500, 1000], stretch: 6, vstretch: true, sizeK: [[0, 0.17, 1.971, 1.971], [1, 1, 0, 0]],
                                  alphaK: [[0, 1], [0.7, 1], [1, 0]], cols: ['#ffffb9af'], z: z });
            });
            [[0, 10], [0.1, 20], [0.2, 5]].forEach(function (b) {
                system(p, x, y, { tex: 'Sparkles_01_r0', delay: b[0], burst: b[1], life: [0.5, 1.5], size: [25, 75], r: 125,
                                  shell: true, vyR: [50, 750], limit: 500, rot: true, spin: [-180, 180], quad: true,
                                  sizeK: [[0, 1, 0, 0], [1, 0.041, -2.98, -2.98]], alphaK: [[0, 1], [0.6, 1], [1, 0]],
                                  cols: ['#ffffb9ff'], z: z });
            });
        }
    };

    // ------------------------------------------------------------------ icon trong popup (PkmIconManager)
    var ICON_PARTS = ['candyBarProgress', 'TierBg', 'progressText', 'newNoti', 'monsterCover', 'upgradeGlowEffect', 'tierRibbon'];
    /** TurnOffAllComponent + TurnOnPokemonIcon: chỉ còn quái + nền vòng kẹo màu hạng. Trả scaleWrapper. */
    function iconOnly(ic, id) {
        var sw = MHLayout.find(ic, 'scaleWrapper') || ic, i;
        for (i = 0; i < ICON_PARTS.length; i++) { var n = MHLayout.find(sw, ICON_PARTS[i]); if (n) n.setVisible(false); }
        MHLobbyPopups.lvUp(sw, false);
        B.setSprite(MHLayout.find(sw, 'monster'), 'PokemonCollection/' + id);
        var gb = MHLayout.find(sw, 'candyBarGrayBg');
        if (gb) { gb.setVisible(true); if (gb._vis) MHArt.tint(gb._vis, B.tierBg(MHData.monsters[id].tier)); }
        return sw;
    }
    function candyText(sw, c, need) {
        var t = MHLayout.find(sw, 'progressText');
        if (!t) return;
        t.setVisible(true);
        var s = need ? '<size=140%>' + c + '</size>/' + need : 'MAX';
        if (t._ct !== s) { t._ct = s; MHLayout.setText(t, s); }
    }
    function candyBar(sw, frac) {
        var b = MHLayout.find(sw, 'candyBarProgress');
        if (b && b._vis && b._vis.setPercentage) b._vis.setPercentage(100 * Math.max(0, Math.min(1, frac)));
    }
    /** TurnOnCandy: vòng kẹo màu hạng, chữ "<size=140%>c</size>/need" (need 0 = hết cấp: "MAX", vòng đầy), mũi tên LÊN khi đủ (đợt 10). */
    function candyRing(sw, id, c, need) {
        var b = MHLayout.find(sw, 'candyBarProgress');
        if (b) { b.setVisible(true); if (b._vis) MHArt.tint(b._vis, MHLobbyPopups.tierColor(MHData.monsters[id].tier)); }
        candyBar(sw, need ? c / need : 1);
        candyText(sw, c, need);
        MHLobbyPopups.lvUp(sw, need > 0 && c >= need);
    }
    /**
     * Cung vòng kẹo [a, e] (phần 0..1 theo chiều kim đồng hồ từ đỉnh sprite) để rút kẹo chạy XUÔI — anh chốt 09/10: vòng quanh
     * pet luôn phải chạy xuôi. Gốc (EvolvePopupManager.Update) giảm VisibleAmount nên mép CUỐI lùi ngược chiều kim về đỉnh;
     * ở đây mép cuối đứng yên ở e, mép đầu chạy theo chiều kim tới e. ProgressTimer chỉ vẽ cung bắt đầu từ đỉnh, xoay nó là
     * xoay luôn hình vòng (bát giác lệch, lệch khỏi nền xám) -> vòng nguyên (sprite + màu của ProgressTimer cũ) cắt bằng
     * ClippingNode, khuôn = ProgressTimer NGƯỢC chiều kim (phần e - a) xoay e x 360 độ quanh tâm vòng, phóng 1,5 cho phủ kín
     * vòng ở mọi góc xoay. Trả {set(a), done()} (done: gỡ khuôn, hiện lại ProgressTimer cũ) hoặc null.
     */
    function forwardArc(sw, e) {
        var b = MHLayout.find(sw, 'candyBarProgress'), pt = b && b._vis, d = b && b._def;
        // đợt 11: vòng kẹo trong thẻ ẩn hình (roff) -> không dựng cung rút (kẹo rút vẫn chạy ở số k/N)
        if (!pt || !d || !d.rd || d.roff || !pt.getSprite || typeof cc.ClippingNode === 'undefined') return null;
        var ring = MHArt.sprite(d.rd, d.ss), mask = MHArt.radial(d.rd, e, 0, d.ss);
        var cs = pt.getContentSize(), ap = pt.getAnchorPoint(), sx = pt.getScaleX(), sy = pt.getScaleY();
        ring.setPosition(pt.getPosition());
        ring.setColor(pt.getColor());
        ring.setOpacity(pt.getOpacity());
        mask.setAnchorPoint(0.5, 0.5);
        mask.setPosition(pt.getPositionX() + (0.5 - ap.x) * cs.width * sx, pt.getPositionY() + (0.5 - ap.y) * cs.height * sy);
        mask.setScale(sx * 1.5, sy * 1.5);
        mask.setRotation(e * 360);
        var cn = new cc.ClippingNode(mask);
        cn.addChild(ring);
        b.addChild(cn, pt.getLocalZOrder());
        MHLayout.restamp(cn);
        mask.setGlobalZOrder(cn.getGlobalZOrder());
        pt.setVisible(false);
        return {
            set: function (a) { mask.setPercentage(100 * Math.max(0, Math.min(e, e - a))); },
            done: function () { cn.removeFromParent(true); pt.setVisible(true); }
        };
    }
    /** Kẹo cần lên cấp kế ở cấp lv (0 = đã hết cấp). */
    function needAt(id, lv) {
        if (lv >= MHRules.maxLevel(MHData.monsters[id].tier)) return 0;
        var sk = MHRules.skillAt(id, lv);
        return sk ? sk.candy : 0;
    }
    /** Candytoup của dòng skill cấp lv (kể cả cấp cuối: gốc vẫn chia theo số này khi rút kẹo). */
    function rowCandy(id, lv) { var sk = MHRules.skillAt(id, lv); return sk ? sk.candy : 0; }

    // ------------------------------------------------------------------ LevelupPopup
    /** Việc 11: nhịp màn lên cấp (giây, tính từ lúc đổ kẹo xong = S). */
    var LVUP = { NUM: 0.15, TILE0: 0.55, TILE_STEP: 0.16, COUNT_T: 0.45, COUNT_N: 9, TAP: 0.35 };
    /** Giá trị đếm dở của một ô chỉ số (giữ đúng số chữ số thập phân của cấp cũ / mới). */
    function lerpStat(a, b, k) {
        var v = a + (b - a) * k;
        return (a % 1 === 0 && b % 1 === 0) ? Math.round(v) : MHRules.round2(v, 1);
    }
    /** FlashingEffect của ô chỉ số (như MonsterInfo): bật + alpha 100% <-> 80% mỗi 0,5 s. */
    function flashTile(n) {
        if (!n) return;
        n.setVisible(true);
        var v = n._vis;
        if (!v) return;
        var a = v.getOpacity(), lo = Math.round(a * 0.8);
        v.runAction(cc.repeatForever(cc.sequence(cc.delayTime(0.5), cc.callFunc(function () {
            v.setOpacity(v.getOpacity() === a ? lo : a);
        }))));
    }
    /**
     * Nền bg_hatch vẽ đúng 16:9 (1080 x 1920 thiết kế): máy dài / rộng hơn thì phóng ĐỀU cho phủ kín (cắt bớt hai bên, không
     * kéo méo) — không thì lộ thanh HUD / thanh tab sảnh trên dưới. Đợt 4 (anh 09/11 "gui chưa full trên dưới màn hình dài"):
     * cả màn NỞ TRỨNG (nền 'layout/bg') và TIẾN HOÁ cũng gọi — trước chỉ LEVEL UP gọi nên máy 19,5:9 / 20:9 / 21:9 lộ thanh HUD
     * trên + thanh tab sảnh dưới. Chạm xuyên đã bị chặn bởi tầng chạm của popup (MHLayout.Popup).
     */
    function coverBg(p, host, path) {
        var bg = p.find(path || 'bg'), v = bg && bg._vis;
        if (!v || !host.hy) return;
        var w = v.getContentSize().width * Math.abs(v.getScaleX()), h = v.getContentSize().height * Math.abs(v.getScaleY());
        var k = Math.max(1, (host.hy * 2 + 8) / h, host.hx ? host.hx * 2 / w : 1);
        if (k > 1) v.setScale(v.getScaleX() * k, v.getScaleY() * k);
    }
    function levelUp(host, id, o) {
        o = o || {};
        var lv0 = MHProfile.level(id), need0 = rowCandy(id, lv0), mon = MHData.monsters[id], st0 = MHRules.skillStats(id, lv0);
        var r = MHProfile.levelUp(id, !!o.force);
        if (!r.ok) return null;
        // nextSkillData.Candytoup: mẫu số của chữ + vòng lúc đổ kẹo (video gốc Bubblin Lv1 -> 2: "0/5" lên "3/5", vòng 60%)
        var lv1 = r.lv, need1 = needAt(id, lv1), den = rowCandy(id, lv1) || need0, st1 = MHRules.skillStats(id, lv1);
        if (host.refreshTop) host.refreshTop();
        var p = open(host, 'leveluppopup', { layer: o.layer === undefined ? 2 : o.layer });
        var W = MHLayout, ic = p.find('NewMonsterIcon'), sw = iconOnly(ic, id), lt = p.find('LevelText');
        var nt = p.find('NameText'), old = p.find('mcLvOld'), arw = p.find('mcLvArrow'), tap = p.find('mcTapText');
        var mx = ic.getPositionX(), my = ic.getPositionY(), ics = ic.getScaleX(), allow = false, fill = -1, i;
        var sk = p.find('CurSkillSection (1)');
        if (sk) sk.setVisible(false);
        coverBg(p, host);
        candyRing(sw, id, 0, need1);
        // bảng tên + nhãn hệ + huy hiệu hạng, quầng tia xoay (cùng bộ nở trứng / tiến hoá)
        p.text('NameText', upName(p, mon.name));
        eleTag(p, id);
        spinRays(p, 'NewMonsterIcon/mcHRays');
        p.text('mcLvOld', 'LV ' + lv0);
        p.text('LevelText', 'LV ' + lv0);
        lt.setVisible(false);
        if (tap) tap.setVisible(false);
        // ô chỉ số cấp MỚI (MHRules.skillStats, cùng nguồn ô MonsterInfo) so cấp cũ cùng loại; ô thừa ẩn
        var tiles = [], stats = p.find('mcStats');
        for (i = 0; i < 9; i++) {
            var w = stats ? stats.getChildByName('mcStat' + i) : null, e = st1[i], pv;
            if (!w) continue;
            w.setVisible(false);
            if (!e) continue;
            for (var q = 0; q < st0.length; q++) if (st0[q].t === e.t) pv = st0[q].v;
            B.setSprite(W.find(w, 'elementIcon'), MHRules.STAT_ICON[e.t]);
            tiles.push({ w: w, e: e, pv: pv, tx: W.find(w, 'elementText') });
            W.setText(tiles[tiles.length - 1].tx, MHRules.statText(e, undefined, undefined));
        }
        // vào: ruy băng + tiêu đề bung, bảng tên, dòng LV cũ, mũi tên (thở) lần lượt; icon rơi như gốc
        W.popIn(p.find('mcHRibbon'), 0.05);
        W.popIn(p.find('mcHTitle'), 0.12);
        W.popIn(nt, 0.3);
        W.popIn(old, 0.45);
        W.popBreathe(arw, 0.55, 1.08);
        W.popIn(p.find('NewMonsterIcon/mcHRays'), 0.45, { from: 0.3 });
        ic.setPositionY(my + SCREEN_H);
        // 0-0,5 icon rơi; 0,7: đổ kẹo 0 -> Candytoup cấp CŨ trong 1,2 s (chữ "x/Candytoup cấp mới", vòng x / số đó: không
        // đầy) + Magical Ring
        ic.runAction(cc.sequence(oq(cc.moveTo(0.5, mx, my)), cc.delayTime(0.2), cc.callFunc(function () {
            FX.magicalRing(p.node, mx, my);
            fill = 0;
        })));
        p.node.schedule(function (dt) {
            if (fill < 0) return;
            fill += dt;
            var f = Math.min(1, fill / 1.2), cur = need0 * f;
            candyBar(sw, den ? cur / den : 1);
            candyText(sw, Math.round(cur), den);
            if (f < 1) return;
            fill = -1;
            candyBar(sw, 0);
            MHLobbyPopups.lvUp(sw, false);
            MHSound.play('sfx_levelup');
            burst();
        }, 0);
        // S = đổ xong: chữ kẹo cấp mới + sao bung + loé + chùm hạt + lấp lánh quanh thẻ, icon x1,1 rồi về; +0,15 "LV mới" bung
        // + đếm lv cũ -> mới; +0,55 ô chỉ số bung lần lượt (mỗi ô đếm cũ -> mới rồi hiện "+N" xanh, ô đổi số nhấp nháy);
        // ô cuối xong +0,35: "TAP TO CONTINUE" thở, cho chạm
        function burst() {
            // chữ kẹo cấp mới = kẹo CÒN LẠI / Candytoup cấp mới + vòng theo đó (soát máy v46 06/11: trước ghi cứng "0/5" trong
            // khi MonsterInfo ngay sau ghi "Lv.3 req: 3/5" — Lilfire 6 kẹo, lên cấp tốn 3; video gốc Bubblin còn đúng 0 kẹo)
            var left = MHProfile.candy(id);
            candyText(sw, left, need1);
            candyBar(sw, need1 ? Math.min(1, left / need1) : 1);
            FX.starsRing(p.node, mx, my);
            W.glowFlash(p.node, mx, my, 760, 0, { op: 190, z: FXZ });
            W.sparkBurst(p.node, mx, my, 12, 380, 0.05, { z: FXZ + 2 });
            W.twinkleBox(p.node, mx, my, 520, 500, 6, { d: 54, z: FXZ + 2 });
            ic.runAction(cc.sequence(oq(cc.scaleTo(0.2, ics * 1.1)), oq(cc.scaleTo(0.2, ics))));
            var lx = lt.getPositionX(), ly = lt.getPositionY();
            p.node.runAction(cc.sequence(cc.delayTime(LVUP.NUM), cc.callFunc(function () {
                lt.setVisible(true);
                W.popIn(lt, 0, { over: 1.25 });
                W.count(p.node, lt, lv1, { from: lv0, t: 0.3, fmt: function (v) { return 'LV ' + v; } });
                W.glowFlash(p.node, lx, ly, 420, 0.05, { op: 200, z: FXZ });
                W.sparkBurst(p.node, lx, ly, 10, 220, 0.1, { z: FXZ + 2 });
            })));
            for (var k = 0; k < tiles.length; k++) tileIn(tiles[k], LVUP.TILE0 + k * LVUP.TILE_STEP);
            var end = LVUP.TILE0 + Math.max(0, tiles.length - 1) * LVUP.TILE_STEP + LVUP.COUNT_T + LVUP.TAP;
            p.node.runAction(cc.sequence(cc.delayTime(end), cc.callFunc(function () {
                allow = true;
                if (tap) { tap.setVisible(true); W.popBreathe(tap, 0, 1.06); }
            })));
        }
        function tileIn(t, d) {
            var e = t.e, a = t.pv === undefined ? e.v : t.pv, up = t.pv !== undefined && Math.abs(e.v - t.pv) > 1.401298e-45;
            p.node.runAction(cc.sequence(cc.delayTime(d), cc.callFunc(function () {
                t.w.setVisible(true);
                W.popIn(t.w, 0);
                if (!up || e.v >= 10000) { W.setText(t.tx, MHRules.statText(e, undefined, t.pv)); return; }
                // số đếm cấp cũ -> mới (COUNT_N nấc), nấc cuối = giá trị mới + "+N" xanh
                W.count(p.node, t.tx, LVUP.COUNT_N, { t: LVUP.COUNT_T, fmt: function (k) {
                    if (k >= LVUP.COUNT_N) return MHRules.statText(e, undefined, t.pv);
                    return MHRules.statText({ t: e.t, v: lerpStat(a, e.v, k / LVUP.COUNT_N), cct: e.cct, fmt: e.fmt });
                } });
            }), cc.delayTime(LVUP.COUNT_T), cc.callFunc(function () {
                if (!up) return;
                flashTile(W.find(t.w, 'bg/flashingEffect'));
                // ô nằm trong mcStats (tỉ lệ 1) ở gốc popup như icon (mx, my)
                var sp = t.w.getParent();
                W.sparkBurst(p.node, sp.getPositionX() + t.w.getPositionX() + 60, sp.getPositionY() + t.w.getPositionY(), 6, 120, 0,
                             { d: 26, z: FXZ + 2 });
            })));
        }
        function done() {
            if (!allow || p.closed) return;
            p.close();
            MHLobbyPopups.monsterInfo(host, id, { layer: 0, onChange: o.onChange });
        }
        p.bind({ OnClick: done });
        p.onBack = done;
        return p;
    }

    /** reskin 04/11 (mockup gen/m3/m3_hatch): nhãn hệ dưới bảng tên (mcHTag) tô màu + chữ hệ chính của quái id. */
    function eleTag(p, id) {
        var m = MHData.monsters[id], e0 = m && m.ele ? m.ele[0] : 0, tag = p.find('NameText/mcHTag');
        if (tag && tag._vis) MHArt.tint(tag._vis, MHData.eleBg[e0]);
        MHLayout.setText(p.find('NameText/mcHTagText'), MHRules.ELE_TEXT[e0] || '');
        MHLayout.setText(p.find('mcHTierText'), m ? MHRules.TIER_NAME[m.tier] || '' : '');
    }
    /** reskin: tên quái trên bảng tên in hoa như mockup (bản có ruy băng mcHRibbon). */
    function upName(p, s) { return p.find('mcHRibbon') ? String(s).toUpperCase() : s; }
    /** reskin: quầng tia sau thẻ quái xoay chậm (một vòng 10 s). */
    function spinRays(p, path) {
        var r = p.find(path);
        if (r) r.runAction(cc.repeatForever(cc.rotateBy(10, 360)));
    }

    // ------------------------------------------------------------------ EvolvePopup
    function evolve(host, id, o) {
        o = o || {};
        var mon = MHData.monsters[id], evoId = mon.evoid, evo = MHData.monsters[evoId];
        var lvOld = MHProfile.level(id), pre = MHProfile.candy(id), need0 = needAt(id, lvOld), row0 = rowCandy(id, lvOld);
        var preBar = row0 ? Math.min(1, pre / row0) : 0, evoOld = MHProfile.candy(evoId);
        var r = MHProfile.evolve(id);
        if (!r.ok) return null;
        var lvE = MHProfile.level(evoId), need1 = needAt(evoId, lvE), isNew = MHProfile.isNew(evoId);
        if (host.refreshTop) host.refreshTop();
        MHSound.musicVolume(0.1);
        var p = open(host, 'evolvepopup', { layer: o.layer === undefined ? 2 : o.layer });
        coverBg(p, host);
        var ic = p.find('NewMonsterIcon (1)'), sw = iconOnly(ic, id), nt = p.find('NameText'), sk = p.find('CurSkillSection (1)');
        var mx = ic.getPositionX(), my = ic.getPositionY(), ics = ic.getScaleX(), nts = nt.getScaleX();
        var skx = sk.getPositionX(), sky = sk.getPositionY(), allow = false, drain = -1, add = -1, arc = null;
        candyRing(sw, id, pre, need0);
        p.text('NameText', upName(p, mon.name));
        eleTag(p, id);
        spinRays(p, 'NewMonsterIcon (1)/mcHRays');
        p.text('EvolveDesc', fmt('Wow, your {0} is evolving...', [mon.name]));
        B.setSprite(MHLayout.find(sk, 'SkillIcon'), 'OfficialSpriteCollection/' + evoId, SK_SS);
        MHLayout.setText(MHLayout.find(sk, 'SkillNameText'), MHLobbyPopups.skillText(evoId, lvE));
        sk.setPositionX(skx - screenW());
        ic.setPositionY(my + SCREEN_H);
        // 0-0,8 icon rơi, 0,9: rút kẹo về 0 trong 1,5 s + Magic Drain (vòng rút XUÔI chiều kim: forwardArc)
        ic.runAction(cc.sequence(oq(cc.moveTo(0.8, mx, my)), cc.delayTime(0.1), cc.callFunc(function () {
            FX.magicDrain(p.node, mx, my);
            drain = 0;
            if (preBar > 0) arc = forwardArc(sw, preBar);
        })));
        p.node.schedule(function (dt) {
            if (drain >= 0) {
                drain += dt;
                var f = Math.min(1, drain / 1.5);
                if (arc) arc.set(preBar * f);
                else candyBar(sw, preBar * (1 - f));
                candyText(sw, Math.floor(pre * (1 - f)), row0);
                if (f >= 1) {
                    drain = -1;
                    if (arc) { arc.done(); arc = null; }
                    candyBar(sw, 0);
                    mainSeq();
                }
            } else if (add >= 0) {
                // kẹo dạng mới evoOld -> evoOld + 1 trong 1,125 s (chữ giữ số cũ tới cuối)
                add += dt;
                var g = Math.min(1, add / 1.125);
                candyBar(sw, need1 ? (evoOld + g) / need1 : 1);
                if (g >= 1) { add = -1; candyText(sw, evoOld + 1, need1); allow = true; }
            }
        }, 0);
        // S = rút xong: Shiny Loop + sfx_levelup; +1,6 đổi sang dạng mới (sau màn lóa); +3,2 sfx_evolve, icon x1,1;
        // +3,7 tên phình; +4,6 skill bay vào 0,3 s; +5,4 sao bung, nhạc 0,5, "Congrats...", cộng kẹo
        function mainSeq() {
            FX.shinyLoop(p.node, mx, my);
            MHSound.play('sfx_levelup');
            p.node.runAction(cc.sequence(cc.delayTime(1.6), cc.callFunc(function () {
                iconOnly(ic, evoId);
                candyRing(sw, evoId, evoOld, need1);
                p.text('NameText', upName(p, evo.name));
                eleTag(p, evoId);
                var nn = MHLayout.find(sw, 'newNoti');
                if (nn) nn.setVisible(isNew);
            }), cc.delayTime(1.6), cc.callFunc(function () { MHSound.play('sfx_evolve'); })));
            ic.runAction(cc.sequence(cc.delayTime(3.2), oq(cc.scaleTo(0.25, ics * 1.1)), oq(cc.scaleTo(0.25, ics))));
            nt.runAction(cc.sequence(cc.delayTime(3.7), oq(cc.scaleTo(0.25, nts * 1.1)), oq(cc.scaleTo(0.25, nts)),
                cc.delayTime(0.4), cc.callFunc(function () { sk.runAction(oq(cc.moveTo(0.3, skx, sky))); }), cc.delayTime(0.8),
                cc.callFunc(function () {
                    FX.starsRing(p.node, mx, my);
                    MHSound.musicVolume(0.5);
                    p.text('EvolveDesc', fmt('Congrats, your {0} evolved into {1}!', [mon.name, evo.name]));
                    add = 0;
                })));
        }
        function done() {
            if (!allow || p.closed) return;
            p.close();
            MHLobbyPopups.monsterInfo(host, evoId, { layer: 0, onChange: o.onChange });
        }
        p.bind({ OnClick: done });
        p.onBack = done;
        return p;
    }

    // ------------------------------------------------------------------ TutorialLevelupPopup
    /**
     * at = node icon quái đủ kẹo (ô đội / thẻ bộ sưu tập). Vùng sáng (tay chỉ + vùng chạm 260 x 318) đặt dưới tâm icon
     * 75 px; thoại lên trên nếu vùng sáng nằm dưới giữa màn, kèm dải tối cùng phía. Chạm nền khi chữ đang gõ = hiện
     * hết chữ; trạng thái 0 / 2 chạm nền = vùng sáng nảy (punch 0,3 trong 0,3 s). Không có nút đóng, không nhận back.
     */
    function tutorial(host, id, at, o) {
        o = o || {};
        var mon = MHData.monsters[id], lv = MHProfile.level(id), need = needAt(id, lv);
        var price = MHRules.levelUpGems(mon.tier, lv);
        var p = open(host, 'tutorialleveluppopup', { layer: 2 });
        var dlg = p.find('dialogBg (1)'), area = p.find('clickAreaObj');
        var below = p.find('blackGradient_below'), upper = p.find('blackGradient_upper');
        var face = MHLayout.find(dlg, 'picFrame/face'), state = 0, info = null;
        ['Graceful', 'Telling', 'Offer'].forEach(function (n) { var f = MHLayout.find(face, n); if (f) f.setVisible(n === 'Telling'); });
        var tt = new MHTutorial.TeleType(MHLayout.find(dlg, 'contentText'), 25, { boldCaps: true });
        function side(top) { dlg.setPositionY(top ? 600 : -600); upper.setVisible(top); below.setVisible(!top); }
        var wp = p.node.convertToNodeSpace(at.convertToWorldSpace(cc.p(0, 0)));
        area.setPosition(wp.x, wp.y - 75);
        area.setVisible(false);
        side(wp.y - 75 < 0);
        tt.set(fmt(B.loc('TUT2_ENOUGH_TO_LVUP'), [need, mon.name, mon.name]), function () { area.setVisible(true); });
        // GiveGem: 1 s sau khi gõ xong, sfx_drop_gem, gem bay từ giữa màn (số viên theo giá hiện trên thoại, tối đa 12),
        // cộng đúng giá lên cấp như thoại hứa ("it is on me. +{giá}"). Gốc cộng cột lvupprice (starter 25) dù thoại ghi 80
        // rồi LevelupPopup trừ đủ giá, kẹp 0 — người chơi mất gem của mình: lỗi gốc, đã sửa.
        function giveGem() {
            p.node.runAction(cc.sequence(cc.delayTime(1.0), cc.callFunc(function () {
                MHSound.play('sfx_drop_gem');
                MHProfile.addGems(price);
                MHProfile.setTip('lvupTut');
                if (host.gemFly) host.gemFly(null, price, Math.min(12, price));
                else if (host.refreshTop) host.refreshTop();
            })));
        }
        p.bind({
            OnBackgroundClicked: function () {
                if (!tt.done()) { tt.finish(); return; }
                if (state === 0 || state === 2) { MHLayout.punchScale(area, 0.3, 0.3, 0.3, 1, 1); return; }
                if (state === 1) {
                    side(true);
                    tt.set(fmt(B.loc('TUT2_LEVELUPNOW'), [mon.name]));
                    var lp = p.find('levelupPos');
                    area.setPosition(lp.getPosition());
                    area.setVisible(true);
                    state = 2;
                } else if (state === 3) {
                    tt.set(mon.evoid >= 1 ? fmt(B.loc('TUT2_EVOLVE'), [mon.name, mon.evolv]) : B.loc('TUT2_EVOLVE_UNABLE'));
                    state = 4;
                } else if (state === 4) p.close();
            },
            OnClickableAreaClicked: function () {
                if (state === 0) {
                    info = MHLobbyPopups.monsterInfo(host, id, { layer: 0, onChange: o.onChange });
                    area.setVisible(false);
                    side(false);
                    tt.set(fmt(B.loc('TUT2_GIVEGEM'), [price]), giveGem);
                    state = 1;
                } else if (state === 2) {
                    area.setVisible(false);
                    tt.set(fmt(B.loc('TUT2_CONGRATS_LVUP'), [mon.name]));
                    // ChangeTabView (event 1001): MonsterInfo đóng; LevelupPopup tầng 3 trừ gem + kẹo ngay, không soát gem
                    if (info && !info.closed) info.close();
                    levelUp(host, id, { layer: 3, force: true, onChange: o.onChange });
                    state = 3;
                }
            }
        });
        p.onBack = function () {};
        return p;
    }

    // ------------------------------------------------------------------ BreedPopup
    var F = Math.fround || function (x) { return x; };
    /**
     * DOShakePosition(dur, strength px, vibrato, randomness 90, snapping false, fadeOut true) (DOTween.Shake): floor(vibrato x
     * dur) đoạn (ít nhất 2), đoạn i dài tỉ lệ (i + 1); góc đầu Random(0, 360), mỗi điểm sau quay 180 ± 90 độ; điểm i lệch
     * (mag cos(góc) cos(r), mag sin(góc)) với r = Random(±90) (quay quanh trục Y), mag giảm đều strength / số đoạn; điểm cuối về
     * chỗ cũ; mỗi đoạn đi THẲNG (SetShake ép Linear). Trả cc.sequence chạy trên node.
     */
    function shakeSeq(node, dur, str, vib) {
        var tot = Math.max(2, Math.floor(F(vib * F(dur)))), durs = [], sum = 0, i;
        for (i = 0; i < tot; i++) { durs.push(dur * (i + 1) / tot); sum += durs[i]; }
        var mag = str, dec = str / tot, ang = rnd(0, 360), x0 = node.getPositionX(), y0 = node.getPositionY(), acts = [];
        for (i = 0; i < tot; i++) {
            var tx = 0, ty = 0;
            if (i < tot - 1) {
                if (i > 0) ang = ang - 180 + rnd(-90, 90);
                var r = rnd(-90, 90) * Math.PI / 180, a = ang * Math.PI / 180;
                tx = mag * Math.cos(a) * Math.cos(r);
                ty = mag * Math.sin(a);
                mag -= dec;
            }
            acts.push(cc.moveTo(durs[i] * dur / sum, x0 + tx, y0 + ty));
        }
        return cc.sequence(acts);
    }
    /**
     * BreedPopupManager.Init (tầng 2, không hiệu ứng mở): nhạc sảnh tắt dần 1 s, sfx_egg_breed lặp; +1 kẹo ghi NGAY (UpdateDatabase
     * cuối Init). Sequence: 1,5 nứt 1 + rung (0,3 s, 25 px, 20); 2,4 nứt 2 + rung (28,75 px); 3,3 rung riêng (0,9 s, 32,5 px,
     * 40); 3,6 Shiny Loop + sfx_levelup; 5,2 hiện quái (vòng kẹo số CŨ), tên, NEW nếu NewCaught; 5,68 tắt trứng, StopSFX,
     * sfx_evolve; 6,8 icon x1,1 rồi về, 7,3 tên x1,1 rồi về (mỗi nhịp 0,25 s OutQuad); 8,2 skill bay vào 0,3 s; 9,0 sao bung,
     * nhạc sảnh phát lại từ đầu 0 -> 0,5 trong 1 s, "<tên> hatched from the Egg!", kẹo đếm qty -> qty + 1 trong 1,125 s
     * ("qty/need" không cỡ chữ), xong mới cho chạm (đóng: trượt lên 0,4 s).
     * Popup gốc nằm trong ObjectPool cả phiên sảnh, newNoti chỉ được BẬT (không ai tắt): đã hiện NEW một lần thì các lần nở
     * sau trong phiên sảnh vẫn hiện (host._hatchNew).
     */
    var HATCH_FXZ = 9000;
    function hatch(host, id, o) {
        o = o || {};
        var mon = MHData.monsters[id], lv = MHProfile.level(id), need = rowCandy(id, lv), qty = MHProfile.candy(id);
        var p = open(host, 'breedpopup', { layer: 2 });
        coverBg(p, host, 'layout/bg');
        MHSound.fadeOutMusic(1);
        MHSound.loop('sfx_egg_breed');
        var ic = p.find('NewMonsterIcon'), sw = MHLayout.find(ic, 'scaleWrapper'), nt = p.find('NameText');
        var sk = p.find('CurSkillSection (1)'), egg = p.find('EggObject'), oh = p.find('OhText');
        var ix = ic.getPositionX(), iy = ic.getPositionY(), ics = ic.getScaleX(), nts = nt.getScaleX();
        var skx = sk.getPositionX(), sky = sk.getPositionY(), allow = false, add = -1;
        ic.setVisible(false);
        nt.setVisible(false);
        p.text('EvolveDesc', 'The egg is hatched...');
        B.setSprite(MHLayout.find(sk, 'SkillIcon'), 'OfficialSpriteCollection/' + id, SK_SS);
        MHLayout.setText(MHLayout.find(sk, 'SkillNameText'), MHLobbyPopups.skillText(id, lv));
        sk.setPositionX(skx - screenW());
        oh.setVisible(true);
        if (p.find('mcHRibbon')) MHLayout.setText(oh, 'OH?');
        egg.setVisible(true);
        p.show('EggObject/eggCrack1', false);
        p.show('EggObject/eggCrack2', false);
        // Sequence gốc (DOTween) đếm từ khung dựng popup. Popup này hay dựng trong update (Finish now / hết giờ ở tab Breed):
        // cc.delayTime bỏ dt nhát đầu nên khung sau dựng mà nghẽn là cả dòng trễ theo (đo 08/10 trên BlueStacks: 0,115 s).
        // Đếm bằng schedule của node thì dt khung đó vẫn được cộng.
        var T = 0, evs = [];
        function at(t, fn) { evs.push({ t: t, fn: fn }); evs.sort(function (a, b) { return a.t - b.t; }); }
        at(1.5, function () { p.show('EggObject/eggCrack1', true); egg.runAction(shakeSeq(egg, 0.3, 25, 20)); });
        at(2.4, function () { p.show('EggObject/eggCrack2', true); egg.runAction(shakeSeq(egg, 0.3, 28.75, 20)); });
        at(3.3, function () { egg.runAction(shakeSeq(egg, F(F(0.3) * 3), 32.5, 40)); });
        // m__3 / m__6 gốc spawn ở icon - (0, 0, 2) / - (0, 0, 1): trước mọi thứ của popup, kể cả icon (z thứ tự 4500)
        at(3.6, function () { FX.shinyLoop(p.node, ix, iy, HATCH_FXZ); MHSound.play('sfx_levelup'); });
        at(5.2, function () {
            // reskin 04/11 (mockup gen/m3/m3_hatch): ruy băng giữ nguyên, chữ "OH?" -> "NEW MONSTER!"; nhãn hệ dưới bảng tên tô
            // màu hệ chính; quầng tia sau thẻ xoay chậm. Bản không có ruy băng thì ẩn chữ như gốc.
            if (p.find('mcHRibbon')) MHLayout.setText(oh, 'NEW MONSTER!');
            else oh.setVisible(false);
            eleTag(p, id);
            spinRays(p, 'NewMonsterIcon/mcHRays');
            ic.setVisible(true);
            iconOnly(ic, id);
            candyRing(sw, id, qty, needAt(id, MHProfile.level(id)));
            nt.setVisible(true);
            p.text('NameText', upName(p, mon.name));
            if (MHProfile.isNew(id)) host._hatchNew = true;
            var nn = MHLayout.find(sw, 'newNoti');
            if (nn) nn.setVisible(!!host._hatchNew);
        });
        at(5.68, function () { egg.setVisible(false); MHSound.stopEffects(); MHSound.play('sfx_evolve'); });
        at(6.8, function () { ic.runAction(cc.sequence(oq(cc.scaleTo(0.25, ics * 1.1)), oq(cc.scaleTo(0.25, ics)))); });
        at(7.3, function () { nt.runAction(cc.sequence(oq(cc.scaleTo(0.25, nts * 1.1)), oq(cc.scaleTo(0.25, nts)))); });
        at(8.2, function () { sk.runAction(oq(cc.moveTo(0.3, skx, sky))); });
        at(9.0, function () {
            FX.starsRing(p.node, ix, iy, HATCH_FXZ);
            MHSound.fadeInMusic('lobby', 0.5, 1);
            add = 0;
            p.text('EvolveDesc', mon.name + ' hatched from the Egg!');
        });
        var pt = MHLayout.find(sw, 'progressText');
        p.node.schedule(function (dt) {
            T += dt;
            while (evs.length && evs[0].t <= T) evs.shift().fn();
            if (add < 0) return;
            add += dt;
            if (add < 1.125) {
                var c = MHRules.lerpF(qty, qty + 1, add / 1.125);
                candyBar(sw, c / need);
                if (pt) { var s = Math.floor(c) + '/' + need; if (pt._ct !== s) { pt._ct = s; MHLayout.setText(pt, s); } }
            } else {
                add = -1;
                if (pt) { pt._ct = null; MHLayout.setText(pt, '<size=140%>' + (qty + 1) + '</size>/' + need); }
                candyBar(sw, (qty + 1) / need);
                allow = true;
            }
        }, 0);
        function done() {
            if (!allow || p.closed) return;
            ic.setPosition(ix, iy); ic.setScale(ics); sk.setPosition(skx, sky); nt.setScale(nts);
            p.close();
        }
        p.bind({ OnClick: done });
        p.onBack = done;
        // UpdateDatabase: +1 kẹo (chưa có -> NewCaught), event 1 ChangeTeamMember
        MHProfile.addCandy(id, 1);
        if (host.refreshTop) host.refreshTop();
        return p;
    }

    return { levelUp: levelUp, evolve: evolve, tutorial: tutorial, hatch: hatch, shakeSeq: shakeSeq, FX: FX };
})();
