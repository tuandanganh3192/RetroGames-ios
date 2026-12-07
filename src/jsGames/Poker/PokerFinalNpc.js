/**
 * Poker - PokerFinalNpc.js - hai NPC SONG cua bo ao CHAMPIONSHIP FINAL TABLE (cung mot co gai):
 *  - HOSTESS sanh (mockup pk0_lobby: vest satin ngoc luc bao, tay cam A/K bich + tay kia chong chip);
 *  - DEALER ban (mockup pk_table: so mi trang, gile den, no xanh, buoc toc duoi ngua; dung giua tren SAU khay chip,
 *    TRUOC thanh vien ban; tay trai chia mot la, tay phai cam bo bai).
 *
 * Luat cung cua anh (NPC game bai luon dong ngay ban _dev dau - cach lam Gin / Pusoy / Pusoy Dos):
 *  - than tinh (mau mockup that, khoet vung dau) + DAU CUNG 'hdr' QUAY LIEN TUC quanh chan co theo hinh sin
 *    (+-1,5 do) + 9 khung DAI CO 'hb0..8' (co + toc ruoi uon theo goc) HOA dan giua 2 khung ke -> khong duong ghep;
 *  - mat / mieng = manh nho (ey_* / mo_*) tren nut `face` (quay cung dau cung); khung giua do RIFE noi suy tu to bieu
 *    cam Codex (chop, nhay mat, cuoi nhe, lim dim); doi manh = HOA ~0,06 s, KHONG bat / tat theo nhip (giat);
 *  - MOI khung hinh tinh lai (schedule tren chinh node NPC -> roi cay la dung), khong tao node / chuoi / mang moi.
 * Toan bo manh cua mot NPC nam chung MOT tam atlas res/PokerFinal/npc/<lobby|dealer>.webp (N.R = o [x, y, w, h] px).
 * Nguon + script: poker-reskin-art/npc (s0_plate -> s1_faces -> s2_keys -> s3_head -> s4_cut -> s5_js; xem s6_prev).
 *
 * API:
 *   PokerFinal.npc.lobby(parent, z, W)  -> node (neo TRAI nhu mockup, W = be ngang man 889 / 1111 du)
 *   PokerFinal.npc.dealer(parent, z, W) -> node (neo GIUA)
 *     hoac (parent, x, y, z): (x, y) = goc node = giua mep DUOI hop than (mac dinh PokerFinal.npc.at(kind, W)).
 *   node.react(kind)  kind 'smile' | 'wink' | 'nod': mot cu bieu cam ngan (bat dau o nhip nghi ke tiep, < 0,1 s);
 *                     node.nod() = react('nod')
 *   hostess: node.greetUp(on, zUp = 9) - luc chao chi nua TREN len zUp, chan / vay o lai duoi thanh duoi sanh.
 *   dealer (05/11: 2 trang thai - NGHI tay dat mep ban / CHIA tay vung theo huong la bay, xem DATA dl):
 *           node.handPos() (= dealFrom()) / handAt(dir) / deckAt() / trayAt() -> cc.p trong he toa do PARENT: bo bai
 *           dang kep (san sang), diem la roi tay khi vung huong dir, bo bai luc nghi, tam khay chip.
 *           node.dirTo(x) -> 'L' | 'D' | 'T' (huong vung toi diem x).
 *           node.dealTo(dir, cb(diemRoi), fast) - chia MOT la (xep hang khi goi lien tiep), cb dung luc la roi tay;
 *           node.dealPose(cb) | dealPose(giay, cbMoiLa) - tuong thich cu (huong xuong);
 *           node.pushPose(cb) - vuon tay xuong phia pot (gom cuoc / day pot) + gat dau. node.busy().
 * Viet ES5 (SpiderMonkey cua JSB).
 */
(function () {
    var PF = PokerFinal, PX = PF.PX;

    /* ---- DATA lb (s5_js.py) ---- */
    /**
     * HOSTESS sanh: toa do = diem thiet ke TUONG DOI goc node (giua mep DUOI hop than, y len); goc node = PF.at(at[0], at[1], W,
     * ax) (at = px tren man cat 1536x864). body / head / band = tam than / dau cung / dai co; piv = truc quay (chan co);
     * eye / mouth = tam manh mat / mieng; ang = goc 9 khung dai co (do, + = setRotation +); R = o [x, y, w, h] px trong
     * atlas `f` (aw x ah). SWAY = chu ky lac dau (giay); GLANCE = giay giu mat liec; T0 / E0 = pha dau (lech nhip).
     * deal / deck / tray = tay chia / bo bai / tam khay chip. arm = canh tay trai: piv = vai, hand = tay chia, rigid =
     * tam manh cung aLr (cang tay + ban tay + la bai, quay quanh piv), ang / c = goc + tam cac khung doan uon aL<i>.
     */
    var LB = {
        key: 'pkf_npc_lobby', f: 'npc/lobby.webp', aw: 1163, ah: 786, at: [360.00, 864], ax: 0,
        body: [0.00, 270.83], head: [-18.06, 440.28], band: [-18.06, 374.17], piv: [0.00, 359.95], eye: [20.83, 428.61], mouth: [13.06, 400.00],
        bodyB: [0.00, 49.44],
        ang: [-1.5, -1.125, -0.75, -0.375, 0, 0.375, 0.75, 1.125, 1.5],
        R: {
            body: [0, 0, 575, 623], bodyb: [579, 231, 575, 178], hdr: [579, 0, 290, 227], hb0: [807, 597, 290, 29],
            hb1: [579, 658, 290, 29], hb2: [873, 658, 290, 29], hb3: [579, 691, 290, 29], hb4: [873, 691, 290, 29],
            hb5: [579, 724, 290, 29], hb6: [873, 724, 290, 29], hb7: [579, 757, 290, 29], hb8: [873, 757, 290, 29],
            ey_b1: [939, 413, 110, 57], ey_k1: [807, 475, 110, 57], ey_b2: [1053, 413, 110, 57], ey_k2: [921, 475, 110, 57],
            ey_w1: [579, 597, 110, 57], ey_w2: [693, 597, 110, 57], ey_k3: [1035, 475, 110, 57], ey_g1: [579, 475, 110, 57],
            ey_g2: [693, 475, 110, 57], ey_k4: [579, 536, 110, 57], ey_l1: [807, 536, 110, 57], ey_l2: [921, 536, 110, 57],
            ey_l3: [1035, 536, 110, 57], ey_k5: [693, 536, 110, 57], mo_l1: [669, 413, 86, 58], mo_l2: [759, 413, 86, 58],
            mo_l3: [849, 413, 86, 58], mo_k5: [579, 413, 86, 58]
        },
        SWAY: 6.4, GLANCE: 0.9, T0: 6.2245, E0: 0,
        EYES: ['b1', 'k1', 'b2', 'k2', 'w1', 'w2', 'k3', 'g1', 'g2', 'k4', 'l1', 'l2', 'l3', 'k5'],
        MOUTHS: ['l1', 'l2', 'l3', 'k5']
    };
    /* ---- het DATA lb ---- */

    /* ---- DATA dl (s5_js.py) ---- */
    /**
     * DEALER ban: toa do = diem thiet ke TUONG DOI goc node (giua mep DUOI hop than, y len); goc node = PF.at(at[0], at[1], W,
     * ax) (at = px tren man cat 1536x864). body / head / band = tam than / dau cung / dai co; piv = truc quay (chan co);
     * eye / mouth = tam manh mat / mieng; ang = goc 9 khung dai co (do, + = setRotation +); R = o [x, y, w, h] px trong
     * atlas `f` (aw x ah). SWAY = chu ky lac dau (giay); GLANCE = giay giu mat liec; T0 / E0 = pha dau (lech nhip).
     * deal / deck / tray = tay chia / bo bai / tam khay chip. arm = canh tay trai: piv = vai, hand = tay chia, rigid =
     * tam manh cung aLr (cang tay + ban tay + la bai, quay quanh piv), ang / c = goc + tam cac khung doan uon aL<i>.
     */
    /**
     * 05/11 (anh: "NPC luon gio tay ra trong rat met, cho 2 trang thai"): than dealer = 12 KHUNG TU THE (r0511/dl:
     * 5 khung khoa Codex cung mat, cung gile den / no xanh - nghi (tay dat mep ban), san sang (2 tay kep bo bai giua),
     * vung tay trai / xuong / phai - + 7 khung giua RIFE), cung luoi x1,8 tren goc node. P = tam khung (du), PATH = 4
     * duong doi tu the (khung dau -> khung cuoi): R nghi -> san sang; L / D / T san sang -> vung tay sang TRAI man (REX,
     * LEO) / XUONG (minh, la chung) / PHAI man (NAOMI). HAND = diem la ROI tay o khung cuoi moi duong (+ 'ready' = bo bai
     * dang kep). deck / tray = bo bai luc nghi (tay phai) / tam khay chip.
     */
    var DL = {
        key: 'pkf_npc_dealer', f: 'npc/dealer.webp', aw: 1024, ah: 689, at: [762.00, 264], ax: 0.5,
        head: [-4.72, 126.94], band: [-4.72, 96.11], piv: [8.10, 89.12], eye: [14.72, 122.22], mouth: [11.67, 109.17],
        deck: [59.03, 45.14], tray: [8.10, 21.99],
        P: { rest: [4.44, 49.44], r1: [5.00, 49.72], r2: [6.39, 49.44], ready: [6.39, 49.44], l1: [6.39, 49.44],
             l2: [-27.50, 49.44], tl: [-30.28, 49.44], d1: [6.67, 49.44], td: [3.89, 49.44], t1: [6.39, 49.44],
             t2: [20.00, 49.44], tr: [23.89, 49.44] },
        PATH: { R: ['rest', 'r1', 'r2', 'ready'], L: ['ready', 'l1', 'l2', 'tl'], D: ['ready', 'd1', 'td'],
                T: ['ready', 't1', 't2', 'tr'] },
        HAND: { L: [-116.67, 66.67], D: [-43.33, 32.78], T: [85.56, 77.22], ready: [16.67, 58.33] },
        ang: [-1.6, -1.2, -0.8, -0.4, 0, 0.4, 0.8, 1.2, 1.6],
        R: {
            hdr: [244, 480, 147, 105], hb0: [395, 480, 147, 24], hb1: [546, 480, 147, 24], hb2: [697, 480, 147, 24],
            hb3: [848, 480, 147, 24], hb4: [0, 639, 147, 24], hb5: [151, 639, 147, 24], hb6: [302, 639, 147, 24],
            hb7: [453, 639, 147, 24], hb8: [604, 639, 147, 24], ey_b1: [907, 639, 51, 22], ey_k1: [962, 639, 51, 22],
            ey_b2: [0, 667, 51, 22], ey_k2: [55, 667, 51, 22], ey_w1: [110, 667, 51, 22], ey_w2: [165, 667, 51, 22],
            ey_k3: [220, 667, 51, 22], ey_g1: [275, 667, 51, 22], ey_g2: [330, 667, 51, 22], ey_k4: [385, 667, 51, 22],
            ey_l1: [440, 667, 51, 22], ey_l2: [495, 667, 51, 22], ey_l3: [550, 667, 51, 22], ey_k5: [605, 667, 51, 22],
            mo_l1: [755, 639, 34, 23], mo_l2: [793, 639, 34, 23], mo_l3: [831, 639, 34, 23], mo_k5: [869, 639, 34, 23],
            p_rest: [0, 160, 258, 156], p_r1: [0, 480, 240, 155], p_r2: [742, 160, 213, 156], p_ready: [0, 320, 207, 156],
            p_l1: [211, 320, 207, 156], p_l2: [365, 0, 337, 156], p_tl: [0, 0, 361, 156], p_d1: [633, 320, 206, 156],
            p_td: [522, 160, 216, 156], p_t1: [422, 320, 207, 156], p_t2: [262, 160, 256, 156], p_tr: [706, 0, 270, 156]
        },
        SWAY: 5.6, GLANCE: 0.7, T0: 3.0251, E0: 5.0,
        EYES: ['b1', 'k1', 'b2', 'k2', 'w1', 'w2', 'k3', 'g1', 'g2', 'k4', 'l1', 'l2', 'l3', 'k5'],
        MOUTHS: ['l1', 'l2', 'l3', 'k5']
    };
    /* ---- het DATA dl ---- */

    (function () {
        var m = {};
        if (LB) m[LB.key] = { f: LB.f, w: LB.aw, h: LB.ah };
        if (DL) m[DL.key] = { f: DL.f, w: DL.aw, h: DL.ah };
        PF.add(m);
    })();

    var FADE = 0.06;

    /** Nhip mat / mieng: mang [mat | null, mieng | null, giay]; null = mat goc (tranh mockup tren dau cung). */
    function seqs(glanceSec) {
        var blink = [['b1', null, 0.035], ['k1', null, 0.035], ['b2', null, 0.035], ['k2', null, 0.07],
                     ['b2', null, 0.035], ['k1', null, 0.035], ['b1', null, 0.035]];
        var wink = [['w1', null, 0.05], ['w2', null, 0.05], ['k3', null, 0.6], ['w2', null, 0.05], ['w1', null, 0.05]];
        var dreamy = [['b1', null, 0.07], ['k1', null, 1.0], ['b1', null, 0.07]];
        // 06/11 (anh: "tat ca cac game bo frame cuoi to lo luoi va liec nhin, trong ghe lam"): bo khung k5 (mieng ha to)
        // va nhip liec (g1 / g2 / k4) - dinh cuoi = mat cuoi l3 + mieng KHEP l1.
        var laugh = [['l1', 'l1', 0.08], ['l2', 'l1', 0.08], ['l3', 'l1', 1.1], ['l2', 'l1', 0.08], ['l1', 'l1', 0.08]];
        var nod = [['b1', null, 0.06], ['k1', null, 0.32], ['b1', null, 0.06], ['k1', null, 0.3], ['b1', null, 0.06]];
        var idle = function (sec) { return [[null, null, sec]]; };
        var lead = idle(FADE);
        return {
            /** vong nghi (~17 s): dung - chop - nhay mat - chop doi - cuoi - lim dim - chop */
            idle: [].concat(idle(1.8), blink, idle(2.8), wink, idle(1.4), blink, idle(0.22), blink,
                            idle(1.5), laugh, idle(1.2), dreamy, idle(1.1), blink, idle(1.9)),
            smile: [].concat(lead, laugh),
            wink: [].concat(lead, wink),
            nod: [].concat(lead, nod)
        };
    }
    var NOD_SEC = 0.9, NOD_DEG = 0.9;

    /**
     * Dung mot NPC song tu bang N (DATA o tren) vao `parent`. Goc node = giua mep DUOI hop than, dat bang
     * PF.at(N.at, W, N.ax) -> trung pixel mockup o man 16:9; man rong hon thi neo theo N.ax.
     */
    function build(N, parent, z, pos) {
        var i, j;
        var hold = new cc.Node();
        hold.setPosition(pos);
        parent.addChild(hold, z || 0);
        var tex = cc.textureCache.addImage(PF.DIR + N.f);
        var fx = function (par, k, x, y, zz) {
            var r = N.R[k], sp = new cc.Sprite(tex, cc.rect(r[0], r[1], r[2], r[3]));
            sp.setScale(PX);
            sp.setPosition(x, y);
            par.addChild(sp, zz || 0);
            return sp;
        };
        // dealer: than = khung TU THE (moi khung mot sprite an san, z tang theo thu tu tren duong -> khung DANG TOI nam
        // tren khung dang roi); hostess: mot manh than tinh
        var PS = null, poseN = null;
        if (N.P && N.PATH) {
            poseN = new cc.Node();
            hold.addChild(poseN, 0);
            PS = {};
            var made = {};
            for (var pk in N.PATH) {
                if (!N.PATH.hasOwnProperty(pk)) continue;
                var arr = [];
                for (j = 0; j < N.PATH[pk].length; j++) {
                    var nm = N.PATH[pk][j];
                    if (!made[nm]) {
                        made[nm] = fx(poseN, 'p_' + nm, N.P[nm][0], N.P[nm][1], (pk === 'R') ? j : 3 + j);
                        made[nm].setVisible(false);
                    }
                    arr.push(made[nm]);
                }
                PS[pk] = arr;
            }
        } else fx(hold, 'body', N.body[0], N.body[1], 0);
        // hostess: phan than DUOI vien thanh duoi sanh = node con rieng (greetUp tach no ra khi chao)
        var low = null;
        if (N.bodyB && N.R.bodyb) {
            low = new cc.Node();
            hold.addChild(low, -1);
            fx(low, 'bodyb', N.bodyB[0], N.bodyB[1], 0);
        }
        var bands = [];
        for (i = 0; i < N.ang.length; i++) {
            var bd = fx(hold, 'hb' + i, N.band[0], N.band[1], 1);
            bd.setVisible(false);
            bands.push(bd);
        }
        var face = new cc.Node();
        face.setPosition(N.piv[0], N.piv[1]);
        hold.addChild(face, 2);
        fx(face, 'hdr', N.head[0] - N.piv[0], N.head[1] - N.piv[1], 0);
        var parts = {};
        var mk = function (kind, list, xy) {
            for (j = 0; j < list.length; j++) {
                var key = kind + '_' + list[j];
                if (!N.R[key]) continue;
                var sp = fx(face, key, xy[0] - N.piv[0], xy[1] - N.piv[1], 1);
                sp.setVisible(false);
                sp._pkZ = 1;
                parts[key] = sp;
            }
        };
        mk('ey', N.EYES, N.eye);
        mk('mo', N.MOUTHS, N.mouth);

        // ---- tu the than (dealer): vi tri = (duong pPath, tham so pU 0..dai-1); ve = HOA 2 khung ke: khung dang roi
        // giu 255 toi nua duong roi mo dan, khung dang toi (nam TREN) hien dan toi nua duong roi giu 255 -> phan chung
        // (gile, khay) khong bao gio thung, canh tay chi "ghost" ngan giua 2 khung ----
        var pPath = 'R', pU = 0, vA = null, vB = null, dP = '', dU = -1;
        var drawPose = function () {
            if (pPath === dP && pU === dU) return;          // dung yen: khong dong vao sprite
            dP = pPath; dU = pU;
            var P = PS[pPath], n1 = P.length - 1, u = pU;
            if (u < 0) u = 0;
            if (u > n1) u = n1;
            var lo = Math.floor(u), f = u - lo;
            if (lo >= n1) { lo = n1; f = 0; }
            var A = P[lo], B = (f > 0.004) ? P[lo + 1] : null;
            if (vA && vA !== A && vA !== B) vA.setVisible(false);
            if (vB && vB !== A && vB !== B) vB.setVisible(false);
            A.setVisible(true);
            A.setOpacity(B ? Math.round(255 * Math.min(1, 2 - 2 * f)) : 255);
            if (B) { B.setVisible(true); B.setOpacity(Math.round(255 * Math.min(1, 2 * f))); }
            vA = A; vB = B;
        };
        var END = function (p) { return PS[p].length - 1; };
        // hang doi buoc: { p: duong, to: pU dich, d: giay, e: 0 deu | 1 cham dan | 2 em 2 dau, cb, rest: buoc ve nghi }.
        // Buoc tao luc GOI (moi la chia mot lan), khung hinh chi doc - khong cap phat gi moi khung.
        var Q = [], cur = null, qP = 'R', qU = 0, readyT = -1;
        var push = function (p, to, d, e, cb, rest) {
            Q.push({ p: p, to: to, d: d, e: e, cb: cb || null, rest: !!rest, u0: 0, t: 0 });
            qP = p; qU = to;
        };
        // dang ve nghi (hoac sap) thi bo buoc do, di tiep tu tu the HIEN TAI
        var unrest = function () {
            if (cur && cur.rest) cur = null;
            while (Q.length && Q[Q.length - 1].rest) Q.pop();
            if (Q.length) { qP = Q[Q.length - 1].p; qU = Q[Q.length - 1].to; }
            else if (cur) { qP = cur.p; qU = cur.to; }
            else { qP = pPath; qU = pU; }
            readyT = -1;
        };
        // tu cuoi hang doi ve SAN SANG (khung chung cua 4 duong)
        var toReady = function () {
            if (qP === 'R') { if (qU < END('R')) push('R', END('R'), POSE.ready * (END('R') - qU) / END('R'), 2); }
            else if (qU > 0) push(qP, 0, POSE.back * qU / END(qP), 2);
        };
        var poseTick = function (dt) {
            // phan thoi gian du cua buoc vua xong chuyen sang buoc ke (khong mat mot khung moi buoc -> nhip chia dung)
            for (var it = 0; it < 6 && (cur || Q.length); it++) {
                if (!cur) {
                    cur = Q.shift();
                    if (cur.p !== pPath) { pU = (cur.p === 'R') ? END('R') : 0; pPath = cur.p; }
                    cur.u0 = pU; cur.t = 0; readyT = -1;
                }
                cur.t += dt;
                var k = (cur.d > 0) ? Math.min(1, cur.t / cur.d) : 1;
                var e = (cur.e === 1) ? 1 - (1 - k) * (1 - k) : (cur.e === 2 ? k * k * (3 - 2 * k) : k);
                pU = cur.u0 + (cur.to - cur.u0) * e;
                if (k < 1) break;
                dt = Math.max(0, cur.t - cur.d);
                var cb = cur.cb;
                cur = null;
                if (cb) cb();
                if (!cur && !Q.length) { readyT = (pPath === 'R' && pU < 0.01) ? -1 : 0; break; }
            }
            drawPose();
            if (cur || Q.length) return;
            if (readyT >= 0) {
                readyT += dt;
                if (readyT >= POSE.wait) {     // het la de chia: dung mot nhip o SAN SANG roi dat tay ve mep ban
                    readyT = -1;
                    qP = pPath; qU = pU;
                    toReady();
                    push('R', 0, POSE.rest, 2, null, true);
                }
            }
        };
        if (PS) drawPose();

        // ---- lac dau: chi so khung THUC k (0..n-1) = hinh sin chu ky N.SWAY (+ nhip gat dau khi react('nod')) ----
        var n = N.ang.length, T = N.SWAY, hA = -1, hB = -1, step = (N.ang[n - 1] - N.ang[0]) / (n - 1);
        var swayK = function (t) {
            var x = 2 * Math.PI * t / T;
            return (n - 1) / 2 + (n - 1) / 2 * (0.8 * Math.sin(x) + 0.2 * Math.sin(2 * x + 1.1));
        };
        var drawHead = function (k) {
            if (k < 0) k = 0;
            if (k > n - 1) k = n - 1;
            var a = Math.floor(k), f = k - a;
            if (a >= n - 1) { a = n - 1; f = 0; }
            var b = (f > 0.004) ? a + 1 : -1;
            if (hA >= 0 && hA !== a && hA !== b) bands[hA].setVisible(false);
            if (hB >= 0 && hB !== a && hB !== b) bands[hB].setVisible(false);
            bands[a].setVisible(true);
            bands[a].setOpacity(255);
            if (b >= 0) { bands[b].setVisible(true); bands[b].setOpacity(Math.round(f * 255)); }
            hA = a; hB = b;
            face.setRotation(b >= 0 ? N.ang[a] + (N.ang[b] - N.ang[a]) * f : N.ang[a]);
        };

        // ---- mat / mieng: 2 "ray" (ey, mo), moi ray toi da 2 manh hien (manh dang giu + manh dang hoa toi) ----
        var mkSegs = function (seq) {
            var out = [], t0 = 0, s;
            for (s = 0; s < seq.length; s++) {
                out.push({ e: seq[s][0] ? (parts['ey_' + seq[s][0]] || null) : null,
                           m: seq[s][1] ? (parts['mo_' + seq[s][1]] || null) : null, t0: t0, d: seq[s][2] });
                t0 += seq[s][2];
            }
            out.T = t0;
            return out;
        };
        var SQ = seqs(N.GLANCE || 0.9);
        var IDLE = mkSegs(SQ.idle), BURST = { smile: mkSegs(SQ.smile), wink: mkSegs(SQ.wink), nod: mkSegs(SQ.nod) };
        var REST = { e: null, m: null, t0: 0, d: 1 };
        var trE = { a: null, b: null }, trM = { a: null, b: null };
        var show = function (sp, op, zz) {
            if (sp._pkZ !== zz) { face.reorderChild(sp, zz); sp._pkZ = zz; }
            sp.setVisible(true);
            sp.setOpacity(Math.round(op));
        };
        var setTrack = function (tr, A, B, f) {
            var na = null, nb = null, oa = 255, ob = 0;
            if (B === A || f <= 0.004) { na = A; }
            else if (A && B) { na = A; nb = B; ob = f * 255; }
            else if (A) { na = A; oa = (1 - f) * 255; }
            else { nb = B; ob = f * 255; }
            if (tr.a && tr.a !== na && tr.a !== nb) tr.a.setVisible(false);
            if (tr.b && tr.b !== na && tr.b !== nb) tr.b.setVisible(false);
            if (na) show(na, oa, 1);
            if (nb) show(nb, ob, 2);
            tr.a = na; tr.b = nb;
        };
        // ve mat tai thoi diem t cua chuoi segs (vong lap neu loop, khong thi sau doan cuoi la mat goc)
        var si = 0, bi = 0;
        var faceAt = function (segs, t, loop, idx) {
            if (t < segs[idx].t0) idx = 0;
            while (idx < segs.length - 1 && t >= segs[idx].t0 + segs[idx].d) idx++;
            var sg = segs[idx], nx = (idx + 1 < segs.length) ? segs[idx + 1] : (loop ? segs[0] : REST);
            var fd = Math.min(sg.d, FADE);
            var f = (t - (sg.t0 + sg.d - fd)) / fd;
            f = (f <= 0) ? 0 : (f >= 1 ? 1 : f * f * (3 - 2 * f));
            setTrack(trE, sg.e, nx.e, f);
            setTrack(trM, sg.m, nx.m, f);
            return idx;
        };

        // ---- trang thai chay (khong cap phat gi moi khung) ----
        var ts = N.T0 || 0, te = N.E0 || 0, pend = null, burst = null, bt = 0, nodT = -1, nodS = 1;
        drawHead(swayK(ts));
        si = faceAt(IDLE, te, true, 0);
        hold.schedule(function (dt) {
            if (dt > 0.1) dt = 0.1;
            ts += dt;
            if (ts >= T) ts -= T;
            var k = swayK(ts);
            if (nodT >= 0) {
                nodT += dt;
                if (nodT >= NOD_SEC) nodT = -1;
                else k += nodS * NOD_DEG / step * Math.sin(Math.PI * nodT / NOD_SEC) * Math.abs(Math.sin(2 * Math.PI * nodT / NOD_SEC));
            }
            drawHead(k);
            if (PS) poseTick(dt);
            if (burst) {
                bt += dt;
                if (bt >= burst.T + FADE) { burst = null; si = faceAt(IDLE, te, true, si); }
                else bi = faceAt(burst, bt, false, bi);
                return;
            }
            te += dt;
            if (te >= IDLE.T) te -= IDLE.T;
            si = faceAt(IDLE, te, true, si);
            // cu bieu cam dang cho: chi bat dau o doan NGHI (mat goc, chua vao vung hoa) -> khong nhay manh
            if (pend) {
                var sg = IDLE[si];
                if (!sg.e && !sg.m && te < sg.t0 + sg.d - FADE) {
                    burst = pend; pend = null; bt = 0; bi = 0;
                }
            }
        }, 0);
        // tho rat nhe quanh goc node (mep duoi than) - tao + chay trong CUNG khung (JSB)
        var breathe = function () {
            var act = cc.repeatForever(cc.sequence(
                cc.scaleTo(1.9, 1.002, 1.005).easing(cc.easeSineInOut()),
                cc.scaleTo(1.9, 1, 1).easing(cc.easeSineInOut())));
            act.setTag(7701);
            hold.runAction(act);
        };
        breathe();

        /**
         * Hostess: luc chao chi NUA TREN noi len tren thanh duoi sanh (chan / vay van nam duoi lop kinh thanh duoi):
         * greetUp(true, zUp = 9) tach manh 'bodyb' ra parent o z cu, dua node len zUp; greetUp(false) tra ve nhu cu.
         */
        var lowOut = false, z0 = 0;
        hold.greetUp = function (on, zUp) {
            var par = hold.getParent();
            if (!low || !par) return;
            if (on && !lowOut) {
                z0 = hold.getLocalZOrder();
                hold.stopActionByTag(7701);
                hold.setScale(1);
                low.retain();
                low.removeFromParent(false);
                par.addChild(low, z0);
                low.release();
                low.setPosition(hold.getPositionX(), hold.getPositionY());
                par.reorderChild(hold, (zUp === undefined || zUp === null) ? 9 : zUp);
                lowOut = true;
            } else if (!on && lowOut) {
                low.retain();
                low.removeFromParent(false);
                hold.addChild(low, -1);
                low.release();
                low.setPosition(0, 0);
                par.reorderChild(hold, z0);
                breathe();
                lowOut = false;
            }
        };
        hold.low = low;

        /** Cu bieu cam ngan: 'smile' (cuoi to), 'wink' (nhay mat), 'nod' (gat nhe + ha mi). */
        hold.react = function (kind) {
            var b = BURST[kind];
            if (!b) return;
            pend = b;
            if (kind === 'nod') {
                nodT = 0;
                nodS = (swayK(ts) > (n - 1) / 2) ? -1 : 1;     // gat VE phia giua -> khong cham bien 9 khung
            }
        };
        /** Tat cua react('nod') (ban goi). */
        hold.nod = function () { hold.react('nod'); };
        var off = function (o) { return cc.p(hold.getPositionX() + o[0], hold.getPositionY() + o[1]); };
        if (PS) {
            /** Bo bai dang kep o tu the SAN SANG (trong he toa do parent) - diem bay mac dinh khi khong biet huong. */
            hold.handPos = function () { return off(N.HAND.ready); };
            hold.dealFrom = hold.handPos;
            /** Diem la ROI tay khi vung huong `dir` ('L' trai man | 'D' xuong | 'T' phai man). */
            hold.handAt = function (dir) { return off(N.HAND[dir] || N.HAND.ready); };
            /** Huong vung tay toi diem (x, y) cua parent: lech trai / phai qua 90 du so voi tam dealer thi vung ngang. */
            hold.dirTo = function (x) {
                var dx = x - hold.getPositionX();
                return (dx < -90) ? 'L' : (dx > 90 ? 'T' : 'D');
            };
            /** Bo bai luc nghi (tay phai). */
            hold.deckAt = function () { return off(N.deck); };
            /** Tam khay chip. */
            hold.trayAt = function () { return off(N.tray); };
            /**
             * CHIA MOT LA huong `dir`: (dang nghi thi nhac 2 tay len SAN SANG 0,16 s) -> vung tay 0,075 s -> la ROI tay:
             * cb(diemRoi) - tao la bay tu diem nay TRONG cb -> tay duoi het + giu 0,06 s -> ve SAN SANG 0,125 s. Goi lien
             * tiep = xep hang (moi la ~0,26 s; `fast` = true (x0,85) | he so thoi gian); het la thi dung 0,3 s roi dat tay ve mep ban.
             * Tra ve so giay tu luc goi toi luc la roi tay.
             */
            hold.dealTo = function (dir, cb, fast) {
                if (!PS[dir]) dir = 'D';
                unrest();
                var sp = (typeof fast === 'number' && fast > 0) ? fast : (fast ? POSE.fast : 1), e = END(dir), wait = 0, i;
                toReady();
                for (i = 0; i < Q.length; i++) wait += Q[i].d;
                if (cur) wait += Math.max(0, cur.d - cur.t);
                push(dir, e - POSE.rel, POSE.up * sp, 0, function () { if (cb) cb(hold.handAt(dir)); });
                push(dir, e, POSE.snap * sp, 1);
                push(dir, e, POSE.hold * sp, 0);
                push(dir, 0, POSE.back * sp, 2);
                return wait + POSE.up * sp;
            };
            /** Con dang chia / dang doi tu the? */
            hold.busy = function () { return !!cur || Q.length > 0; };
            /** Tuong thich cu: dealPose(cb) = mot la huong xuong; dealPose(giay, cbMoiLa) = nhieu la huong xuong. */
            hold.dealPose = function (a, b) {
                if (typeof a !== 'number') { hold.dealTo('D', a ? function () { a(0); } : null); return; }
                var nr = Math.max(1, Math.round(a / POSE.toss));
                for (var j = 0; j < nr; j++) {
                    (function (jj) { hold.dealTo('D', b ? function () { b(jj); } : null); })(j);
                }
            };
            /**
             * Cu chi GOM CUOC / DAY POT: 2 tay len, tay vuon XUONG ve phia pot (0,22 s) - cb luc tay vuon het - giu 0,3 s,
             * ve san sang roi ve nghi; kem gat dau nhe.
             */
            hold.pushPose = function (cb) {
                unrest();
                toReady();
                push('D', END('D'), 0.22, 1, cb || null);
                push('D', END('D'), 0.3, 0);
                push('D', 0, 0.3, 2);
                hold.react('nod');
            };
        }
        return hold;
    }
    // nhip tu the dealer (giay): ready = nghi -> san sang; up = san sang -> la roi tay (rel = con cach khung cuoi bao
    // nhieu khung); snap = phan duoi tay con lai; back = ve san sang; wait = dung o san sang khi het la; rest = ve nghi
    var POSE = { ready: 0.16, up: 0.075, rel: 0.35, snap: 0.035, hold: 0.025, back: 0.125, wait: 0.3, rest: 0.28,
                 fast: 0.85, toss: 0.26 };

    /**
     * Hai cach goi: (parent, z, W) - tu dat dung cho mockup, W = be ngang man (du); hoac (parent, x, y, z) - (x, y) =
     * goc node (giua mep DUOI hop than; mac dinh = PokerFinal.npc.at(kind, W)), x / y null -> cho mockup.
     */
    function make(N, parent, a, b, c) {
        var W = (cc.winSize && cc.winSize.width) || 889, pos, z;
        if (c !== undefined || (b !== undefined && b !== null && b < 700)) {
            z = c;
            pos = (a === undefined || a === null || b === undefined || b === null)
                ? PF.at(N.at[0], N.at[1], W, N.ax) : cc.p(a, b);
        } else {
            z = a;
            pos = PF.at(N.at[0], N.at[1], b || W, N.ax);
        }
        return build(N, parent, z, pos);
    }

    PF.npc = {
        /** Hostess sanh (mockup 4_sanh/01_sanh), neo TRAI: lobby(parent, z, W) | lobby(parent, x, y, z). */
        lobby: function (parent, a, b, c) { return make(LB, parent, a, b, c); },
        /**
         * Dealer ban (mockup 1_ban_choi/01_ban_luot_minh), neo GIUA, TRUOC thanh vien ban: dealer(parent, z, W) |
         * dealer(parent, x, y, z). Node co: react(kind), handPos(), dealFrom(), deckAt(), trayAt(), dealPose(cb |
         * giay, cbMoiLa), pushPose(cb).
         */
        dealer: function (parent, a, b, c) { return make(DL, parent, a, b, c); },
        /** Goc node mac dinh (cho mockup) cua 'lobby' | 'dealer' o man rong W (du). */
        at: function (kind, W) {
            var N = (kind === 'lobby') ? LB : DL;
            return PF.at(N.at[0], N.at[1], W || (cc.winSize && cc.winSize.width) || 889, N.ax);
        },
        LB: LB,
        DL: DL
    };
})();
