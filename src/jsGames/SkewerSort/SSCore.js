/* SSCore.js — luật Skewer Sort (Sort xiên, dòng Goods Sort), dùng chung cho game cocos (global SSCore) và bộ sinh
 * màn tools/ss/gen.js (node, module.exports). Chữ hiển thị tiếng Anh nằm ở SSText.js; chữ tiếng Việt dưới đây chỉ
 * là ghi chú thiết kế cho bộ sinh.
 *
 * Màn: { stalls: [{ layers: [[a,b,c], ...], lock?: {kind, n}, shutter?: {open, closed, phase} }],
 *        customers?: { seats, patience, seed, list: [{ kind, at }] }, intro?: [mã yếu tố mới] }
 *   lớp đầu mảng là lớp trước; 0 = ô trống; món là số 1..T. Quầy xếp lưới 3 cột từ trên xuống, hàng cuối thiếu thì
 *   canh giữa (layout).
 *
 * Luật (lõi đối chiếu AmanitaDev/GoodsSort, MIT — MatchGroup / SingleGroup / GroupBlocker / LevelPrefab):
 *   - mỗi quầy 3 ô, chỉ lớp trước chạm được; kéo một món sang ô trống của quầy khác;
 *   - quầy đủ 3 món giống nhau thì dọn, lớp sau lên thay; lớp trước trống hết cũng lên lớp sau;
 *   - thắng khi hết món; thua khi hết giờ, không còn nước đi, hoặc để khách bỏ đi.
 * Ô đặc biệt (ảnh mẫu có đá / mạng nhện / xác ướp / quan tài; luật từng loại là thiết kế riêng — xem OBST):
 *   - khoá: đang khoá thì không lấy/đặt; web giảm theo mọi lần dọn, stone chỉ theo lần dọn ở quầy kề bên, mummy giảm
 *     theo mọi lần dọn nhưng 15 giây không dọn được bộ nào thì quấn lại +1;
 *   - quan tài (shutter): mở `open` giây, đóng `closed` giây, lặp; đang đóng không lấy/đặt; không tính bế tắc.
 * Khách (theo ảnh mẫu: khách gọi 3 xiên, thanh kiên nhẫn; luật từng kiểu là thiết kế riêng — xem KINDS):
 *   - khách gọi loại món, phải dọn đủ bộ ba loại đó trước khi hết kiên nhẫn, không kịp là thua; loại gọi chọn lúc
 *     khách tới trong số loại còn trên bàn, ưu tiên loại với tới được (pickTypes).
 */
(function (root) {
    'use strict';

    // ---- danh mục yếu tố (giới thiệu đầu màn) --------------------------------------------------------------------
    var OBST = {
        web: { icon: '🕸️', name: 'Mạng nhện', text: 'Quầy bị tơ nhện bọc. Mỗi bộ ba dọn ở bất kỳ đâu gỡ 1 lớp tơ — số trên quầy về 0 là mở.' },
        stone: { icon: '🪨', name: 'Đá rêu', text: 'Chỉ bộ ba dọn ở quầy KỀ BÊN (trên, dưới, trái, phải) mới làm nứt đá. Hãy ghép ngay cạnh nó!' },
        mummy: { icon: '🧟', name: 'Xác ướp', text: 'Mỗi bộ ba gỡ 1 vòng băng, nhưng cứ 15 giây không dọn được bộ nào thì xác ướp quấn lại 1 vòng.' },
        coffin: { icon: '⚰️', name: 'Quan tài', text: 'Nắp quan tài đóng mở theo giờ. Đang đóng thì không lấy hay đặt xiên được — canh lúc mở.' }
    };
    var KINDS = {
        normal: { icon: '🧔', name: 'Khách thường', text: 'Khách gọi một loại xiên: ghép đủ bộ ba loại đó trước khi thanh kiên nhẫn cạn. Không kịp là thua màn!',
                  stages: [{ n: 1, p: 1 }] },
        double: { icon: '🧛', name: 'Khách hai lượt', text: 'Xong đơn đầu, khách gọi tiếp đơn thứ hai — đơn sau thời gian ngắn hơn.',
                  stages: [{ n: 1, p: 1 }, { n: 1, p: 0.75 }] },
        hurry: { icon: '🦇', name: 'Khách vội', text: 'Rất ít thời gian, nhưng chỉ gọi loại đang bày đủ 3 xiên trên các quầy — gom ngay!',
                 stages: [{ n: 1, p: 0.75, ready: true }] },
        combo: { icon: '🧙', name: 'Khách gọi combo', text: 'Gọi hai loại một lúc: ghép đủ cả hai bộ ba, thứ tự nào cũng được.',
                 stages: [{ n: 2, p: 1 }] },
        generous: { icon: '🎃', name: 'Khách hào phóng', text: 'Phục vụ xong, khách tặng thêm 10 giây vào đồng hồ màn.',
                    stages: [{ n: 1, p: 1 }], gift: 10 },
        picky: { icon: '🧐', name: 'Khách khó tính', text: 'Đang chờ mà anh ghép bộ ba loại KHÁC là khách mất 4 giây kiên nhẫn.',
                 stages: [{ n: 1, p: 1.1 }], wrong: 4 },
        hungry: { icon: '🐺', name: 'Khách ăn khoẻ', text: 'Gọi ba đơn liên tiếp, đơn sau gấp hơn đơn trước.',
                  stages: [{ n: 1, p: 1 }, { n: 1, p: 0.8 }, { n: 1, p: 0.65 }] },
        easy: { icon: '👻', name: 'Khách dễ tính', text: 'Bộ ba loại nào cũng được — lúc để thở.',
                stages: [{ n: 1, p: 1.2, any: true }] },
        impatient: { icon: '👹', name: 'Khách sốt ruột', text: 'Thanh kiên nhẫn tụt nhanh dần về cuối — đừng để tới phút chót.',
                     stages: [{ n: 1, p: 1.35 }], accel: true }
    };
    var INTRO = {
        basic: { icon: '🍢', name: 'Cách chơi', text: 'Chạm một xiên rồi chạm ô trống ở quầy khác. Quầy nào đủ 3 xiên giống nhau là dọn được. Dọn hết là thắng.' },
        layers: { icon: '📚', name: 'Lớp sau', text: 'Hàng mờ phía trên quầy là lớp sau, số +N là còn bao nhiêu lớp. Dọn trống mặt trước thì lớp sau lên thay.' },
        seats2: { icon: '🪑', name: 'Hai khách cùng lúc', text: 'Quán có hai chỗ: hai khách chờ song song, mỗi người một thanh kiên nhẫn.' }
    };
    var MUMMY_REWRAP = 15, CUST_GAP = 3;
    /**
     * Người chơi TRUNG BÌNH dùng để đổi "số nước" ra giây cho kiên nhẫn khách: react giây để thấy đơn, mỗi nước
     * base + perItem x số món đang bày (tìm món trong bàn đông lâu hơn). Bot đo độ khó dùng cùng dạng (run/moveTime).
     * Trùng bot AVG của tools/ss/gen.js. 27/10 chậm lại ~1,6 lần (0,6 + 0,03 -> 1,1 + 0,045): nhịp cũ ~1 giây / nước
     * nhanh hơn người thật trên điện thoại, anh thua giờ ngay màn 4. Đổi số này là phải chạy lại gen.js (--retime).
     */
    var HUMAN = { react: 6, base: 1.1, perItem: 0.045 };

    /** Thẻ giới thiệu của một mã yếu tố (lock: web/stone/mummy, coffin, khách: c_<kind>, basic/layers/seats2). */
    function introCard(id) {
        if (id.indexOf('c_') === 0) return KINDS[id.slice(2)];
        return OBST[id] || INTRO[id];
    }

    // ---- bàn ------------------------------------------------------------------------------------------------------
    function countItems(lv) {
        var n = 0;
        lv.stalls.forEach(function (st) { st.layers.forEach(function (row) { row.forEach(function (x) { if (x) n++; }); }); });
        return n;
    }

    /** Vị trí quầy: hàng r, x theo đơn vị quầy (hàng cuối thiếu thì canh giữa: x lẻ nửa ô). */
    function layout(lv) {
        // khay phụ (Extra Tray, nối cuối mảng) lấp nốt hàng cuối còn thiếu rồi mới sang hàng mới, quầy cũ hàng đó dịch cho
        // cả hàng căn giữa (anh 27/10: "hàng dưới cùng chưa đủ 3 thì fill nốt, ko thêm hàng mới"; bản trước luôn mở hàng riêng)
        var N = lv.stalls.length, rows = Math.ceil(N / 3), out = [];
        for (var k = 0; k < N; k++) {
            var r = (k / 3) | 0, c = k % 3, inRow = r === rows - 1 ? N - r * 3 : 3;
            out.push({ r: r, x: c + (3 - inRow) / 2, extra: !!lv.stalls[k].extra });
        }
        return out;
    }

    /** Quầy kề bên: cùng hàng cách 1 ô, hoặc hàng trên/dưới lệch không quá nửa ô. Nhớ trên lv (không lộ ra JSON). */
    function neighbors(lv) {
        if (lv._nb && lv._nb.length === lv.stalls.length) return lv._nb;   // thêm khay phụ = quầy hàng cuối dịch -> tính lại
        var P = layout(lv), nb = P.map(function () { return []; });
        for (var a = 0; a < P.length; a++) for (var b = 0; b < P.length; b++) {
            if (a === b || P[a].extra || P[b].extra) continue;
            var dr = Math.abs(P[a].r - P[b].r), dx = Math.abs(P[a].x - P[b].x);
            if ((dr === 0 && Math.abs(dx - 1) < 1e-9) || (dr === 1 && dx <= 0.5 + 1e-9)) nb[a].push(b);
        }
        Object.defineProperty(lv, '_nb', { value: nb, enumerable: false, configurable: true, writable: true });
        return nb;
    }

    function load(lv) {
        var S = lv.stalls.length, f = new Array(S * 3), li = new Array(S), lk = new Array(S);
        for (var k = 0; k < S; k++) {
            var st = lv.stalls[k], L = st.layers;
            for (var i = 0; i < 3; i++) f[k * 3 + i] = L.length ? L[0][i] : 0;
            li[k] = 1;
            lk[k] = st.lock ? st.lock.n : 0;
        }
        // L: các lớp của từng quầy — trỏ thẳng vào dữ liệu màn; vật phẩm sửa lớp thì ownLayers() sao chép trước
        return { f: f, li: li, lk: lk, m: 0, left: countItems(lv), since: 0,
                 L: lv.stalls.map(function (st) { return st.layers; }) };
    }

    function clone(s) {
        return { f: s.f.slice(), li: s.li.slice(), lk: s.lk.slice(), m: s.m, left: s.left, since: s.since, L: s.L };
    }

    function locked(lv, s, k) { return s.lk[k] > 0; }

    /** Quan tài đang mở ở giây t? t == null = bỏ qua (bộ giải, xét bế tắc). */
    function shutOpen(lv, k, t) {
        var sh = lv.stalls[k].shutter;
        if (!sh || t == null) return true;
        if (sh.hold != null && t < sh.hold) return true;            // Chìa xương giữ nắp mở
        return (t + (sh.phase || 0)) % (sh.open + sh.closed) < sh.open;
    }

    /** Giây còn lại tới lúc quan tài đổi trạng thái. */
    function shutLeft(lv, k, t) {
        var sh = lv.stalls[k].shutter, c = sh.open + sh.closed, p = (t + (sh.phase || 0)) % c;
        return p < sh.open ? sh.open - p : c - p;
    }

    function shutClosed(lv, t) {
        for (var k = 0; k < lv.stalls.length; k++) if (!shutOpen(lv, k, t)) return true;
        return false;
    }

    function usable(lv, s, k, t) { return !locked(lv, s, k) && shutOpen(lv, k, t); }

    function advance(lv, s, k) {
        var L = s.L[k], i = s.li[k], b = k * 3;
        if (i < L.length) {
            s.f[b] = L[i][0]; s.f[b + 1] = L[i][1]; s.f[b + 2] = L[i][2]; s.li[k] = i + 1;
        } else {
            s.f[b] = s.f[b + 1] = s.f[b + 2] = 0;
        }
    }

    /** Một bộ ba vừa dọn ở quầy t: gỡ khoá (đá chỉ khi t kề bên), lớp sau lên. */
    function cleared(lv, s, t) {
        s.m++;
        s.left -= 3;
        s.since = 0;
        var nb = neighbors(lv);
        for (var k = 0; k < s.lk.length; k++) {
            if (s.lk[k] <= 0) continue;
            if (lv.stalls[k].lock.kind !== 'stone' || (nb[k] && nb[k].indexOf(t) >= 0)) s.lk[k]--;
        }
        advance(lv, s, t);
    }

    /** Chuyển món ô a sang ô trống b (chỉ số toàn cục quầy*3+ô). Trả 1 nếu quầy đích được dọn. */
    function move(lv, s, a, b) {
        var f = s.f, x = f[a], k = (a / 3) | 0, t = (b / 3) | 0, tb = t * 3, kb = k * 3, r = 0;
        f[a] = 0; f[b] = x;
        if (f[tb] === x && f[tb + 1] === x && f[tb + 2] === x) { cleared(lv, s, t); r = 1; }
        if (!f[kb] && !f[kb + 1] && !f[kb + 2]) advance(lv, s, k);
        return r;
    }

    /** Ổn định bàn sau khi vật phẩm đổi món: quầy trống mặt trước thì lên lớp sau, quầy đủ bộ ba thì dọn. Trả [{x, t}]. */
    function settle(lv, s) {
        var out = [], again = true;
        while (again) {
            again = false;
            for (var k = 0; k < s.f.length / 3; k++) {
                if (locked(lv, s, k)) continue;
                var b = k * 3, f = s.f;
                if (f[b] && f[b] === f[b + 1] && f[b] === f[b + 2]) { out.push({ x: f[b], t: k }); cleared(lv, s, k); again = true; }
                else if (!f[b] && !f[b + 1] && !f[b + 2] && s.li[k] < s.L[k].length) { advance(lv, s, k); again = true; }
            }
        }
        return out;
    }

    /**
     * Còn đường đi không. Chỉ xét quầy CHƯA khoá (khoá chỉ mở nhờ dọn bộ ba; quan tài đóng rồi cũng mở nên coi như mở).
     * Cần cả hai:
     *  1. có loại đủ 3 món ở quầy chưa khoá, tính cả lớp sau (màn 20 lúc cân bằng: đá giữ món thứ ba của mọi loại còn
     *     lại, bàn kẹt vĩnh viễn — bot đi lòng vòng tới trần 319 nước);
     *  2. tới được món đó: còn >= 1 ô trống và có loại ĐANG LỘ đủ 3 (1 ô trống là đủ xoay vòng gom 3 món về một quầy),
     *     hoặc tổng ô trống >= 3 và còn quầy có lớp sau (dọn sạch mặt trước một quầy cần đủ 3 chỗ trống; số ô trống không
     *     đổi khi đi nước, chỉ tăng khi dọn bộ ba). Anh 27/10 (ảnh màn 4): mỗi loại lộ đúng 2, món thứ ba ở lớp sau, chỉ
     *     2 ô trống — luật cũ thiếu điều 2 nên không báo, anh đẩy qua lại tới hết giờ.
     * Không đủ -> thua "hết đường" (bảng hồi sinh tặng khay).
     */
    function canProgress(lv, s) {
        var all = {}, vis = {}, three = false, seen = false, free = 0, deep = false, i, x;
        for (var k = 0; k < s.lk.length; k++) {
            if (s.lk[k] > 0) continue;
            for (i = 0; i < 3; i++) {
                x = s.f[k * 3 + i];
                if (!x) { free++; continue; }
                if ((vis[x] = (vis[x] || 0) + 1) >= 3) seen = true;
                if ((all[x] = (all[x] || 0) + 1) >= 3) three = true;
            }
            for (var li = s.li[k]; li < s.L[k].length; li++) {
                deep = true;
                for (i = 0; i < 3; i++) { x = s.L[k][li][i]; if (x && (all[x] = (all[x] || 0) + 1) >= 3) three = true; }
            }
        }
        return three && ((seen && free >= 1) || (deep && free >= 3));
    }

    /** Trôi dt giây: xác ướp quấn lại 1 vòng sau mỗi MUMMY_REWRAP giây không dọn được bộ nào. Trả true nếu khoá đổi. */
    function tickTime(lv, s, dt) {
        s.since += dt;
        var ch = false;
        while (s.since >= MUMMY_REWRAP) {
            s.since -= MUMMY_REWRAP;
            for (var k = 0; k < s.lk.length; k++) {
                var L = lv.stalls[k].lock;
                if (s.lk[k] > 0 && L.kind === 'mummy' && s.lk[k] < L.n) { s.lk[k]++; ch = true; }
            }
        }
        return ch;
    }

    /**
     * Các nước [a, b], đã gộp nước tương đương: mỗi loại một lần mỗi quầy, một ô trống mỗi quầy, một quầy rỗng-cạn đại
     * diện (quầy không quan tài). t = giây hiện tại (null = coi quan tài như mở).
     */
    function moves(lv, s, t) {
        var S = lv.stalls.length, f = s.f, out = [], tgt = [], seenDead = false, k, b, i;
        for (k = 0; k < S; k++) {
            if (!usable(lv, s, k, t)) continue;
            b = k * 3;
            var e = !f[b] ? b : !f[b + 1] ? b + 1 : !f[b + 2] ? b + 2 : -1;
            if (e < 0) continue;
            if (!f[b] && !f[b + 1] && !f[b + 2] && !lv.stalls[k].shutter) {
                if (seenDead) continue;
                seenDead = true;
            }
            tgt.push(e);
        }
        for (k = 0; k < S; k++) {
            if (!usable(lv, s, k, t)) continue;
            b = k * 3;
            for (i = 0; i < 3; i++) {
                var x = f[b + i];
                if (!x || (i > 0 && f[b] === x) || (i > 1 && f[b + 1] === x)) continue;
                for (var j = 0; j < tgt.length; j++) if (((tgt[j] / 3) | 0) !== k) out.push([b + i, tgt[j]]);
            }
        }
        return out;
    }

    /** Khoá thế cờ: mặt trước từng quầy xếp lại (thứ tự ô không quan trọng) + chỉ số lớp + khoá. */
    function key(lv, s) {
        var p = '', S = lv.stalls.length;
        for (var k = 0; k < S; k++) {
            var b = k * 3, a0 = s.f[b], a1 = s.f[b + 1], a2 = s.f[b + 2], q;
            if (a0 > a1) { q = a0; a0 = a1; a1 = q; }
            if (a1 > a2) { q = a1; a1 = a2; a2 = q; }
            if (a0 > a1) { q = a0; a0 = a1; a1 = q; }
            p += a0 + ',' + a1 + ',' + a2 + ',' + s.li[k] + ',' + s.lk[k] + '|';
        }
        return p;
    }

    var CNT = new Int16Array(256);

    /**
     * Ứng viên nước đi theo kế hoạch kiểu người chơi, mỗi cái [a, b, ưu tiên]:
     *   1. dọn ngay (quầy có đôi + ô trống, món thứ ba đang lộ)                                  1000
     *   2. gom: loại đã lộ đủ 3 món -> quầy tốn ít nước nhất (đem món vào, chật thì dời món lạ ra)  500 - 50 x số nước
     *      (loại khách đang gọi +400; khách khó tính đang chờ thì loại khác tụt xuống 250/150; hoà thì chọn quầy kề đá)
     *   2b. loại khách gọi mới lộ 2 món ở hai quầy: dồn về một quầy chờ món thứ ba               380
     *   3. đào MỘT quầy (giữ trong mem.dig tới khi lộ lớp sau): quầy còn lớp sau, ít món nhất, chỗ
     *      trống nơi khác đủ chứa; smart: ưu tiên quầy mà lớp sau có món đang lộ đủ đôi / khách gọi  200 - 30 x số món
     *   4. còn lại: mọi nước                                                                       0
     * cộng điểm ô đích (dest): thành bộ ba / thành đôi còn chỗ / quầy đã cạn lớp; không bao giờ đặt vào quầy đang đào,
     * hạn chế lấp quầy còn lớp sau. (Bản đầu đào mọi quầy cùng lúc: bot đẩy một món qua lại giữa hai quầy cả trăm nước.)
     * t = giây (quan tài), null = bỏ qua; mem = trí nhớ của một ván (có thể null); focus = { types: {loại: 1}, picky } | null.
     */
    function plan(lv, s, t, smart, mem, focus) {
        mem = mem || {};
        var S = lv.stalls.length, f = s.f, cnt = CNT, use = [], free = [], more = [], k, i, b, x, out = [], allFree = 0;
        var ft = focus ? focus.types : null, nb = neighbors(lv), nearStone = [], guard = [], anyGuard = false;
        var fk = ft ? Object.keys(ft).join(',') : '';
        if (mem.fk !== fk) { mem.fk = fk; mem.dig = null; }
        for (i = 0; i < cnt.length; i++) cnt[i] = 0;   // KHÔNG dùng cnt.fill: SpiderMonkey của JSB không có TypedArray.fill
        for (k = 0; k < S; k++) {
            use[k] = usable(lv, s, k, t);
            free[k] = 0;
            more[k] = s.li[k] < s.L[k].length;
            nearStone[k] = false;
            guard[k] = false;
            if (smart && ft && more[k]) {
                var nx0 = s.L[k][s.li[k]];
                for (i = 0; i < 3; i++) if (nx0[i] && ft[nx0[i]]) guard[k] = true;
                if (guard[k] && use[k]) anyGuard = true;
            }
            if (!use[k]) continue;
            b = k * 3;
            for (i = 0; i < 3; i++) { x = f[b + i]; if (x) cnt[x]++; else free[k]++; }
            allFree += free[k];
        }
        for (k = 0; k < S; k++) {
            if (s.lk[k] > 0 && lv.stalls[k].lock.kind === 'stone' && nb[k]) nb[k].forEach(function (q) { nearStone[q] = true; });
        }
        var dig = mem.dig;
        if (dig != null && (!use[dig] || !more[dig] || s.li[dig] !== mem.digLi)) dig = mem.dig = null;
        // món khách gọi vừa lộ ở lớp sau một quầy khác (vd quan tài vừa mở) -> bỏ quầy đang đào, chọn lại
        if (dig != null && anyGuard && !guard[dig]) dig = mem.dig = null;
        // chọn quầy đào TRƯỚC: ô đích của gom/dồn không được lấp vào nó (bản trước chọn sau -> dồn món khách gọi vào
        // đúng quầy đang đào rồi lại đào nó ra, lặp cả trăm nước — màn 18)
        if (dig == null) {
            var dv = 1e9;
            for (k = 0; k < S; k++) {
                if (!use[k] || !more[k]) continue;
                var n = 3 - free[k], room = allFree - free[k];
                if (!room) continue;
                var v = n * 10 + (room < n ? 25 : 0);
                if (smart) {
                    var nx = s.L[k][s.li[k]];
                    for (i = 0; i < 3; i++) if (nx[i]) { if (cnt[nx[i]] >= 2) v -= 8; if (ft && ft[nx[i]]) v -= 30; }
                }
                if (v < dv) { dv = v; dig = k; }
            }
            if (dig != null) { mem.dig = dig; mem.digLi = s.li[dig]; }
        }
        function emptyAt(k) { var b = k * 3; return !f[b] ? b : !f[b + 1] ? b + 1 : !f[b + 2] ? b + 2 : -1; }
        function have(k, y) { var b = k * 3; return (f[b] === y) + (f[b + 1] === y) + (f[b + 2] === y); }
        function dest(y, src) {                     // ô đích tốt nhất cho món y rời quầy src: [ô, điểm]
            var best = -1, bv = -1e9;
            for (var q = 0; q < S; q++) {
                if (q === src || q === dig || !use[q] || !free[q]) continue;
                var h = have(q, y), n = 3 - free[q], v;
                if (guard[q] && h < 2) continue;                         // đừng lấp quầy có món khách gọi ở lớp sau
                if (h === 2) v = 300;                                    // thành bộ ba
                else if (h === 1 && free[q] === 2) v = more[q] ? 25 : 40; // thành đôi còn chỗ
                else if (!more[q]) v = n === 0 ? 20 : 12 - 6 * n + (h ? 4 : 0);   // quầy đã cạn lớp
                else v = -20 - 6 * n;                                    // lấp quầy còn lớp sau
                if (v > bv) { bv = v; best = emptyAt(q); }
            }
            return [best, bv];
        }
        function add(a, d, pr) { if (d[0] >= 0) out.push([a, d[0], pr + d[1]]); }
        function weight(x, base3, base) {          // ưu tiên theo khách: [bộ ba, gom]
            if (ft && ft[x]) return [base3 + 400, base + 400];
            if (focus && focus.picky) return [700, 350];      // khách khó tính: vẫn dọn loại khác khi cần chỗ
            return [base3, base];
        }
        // 1–2. gom
        for (x = 1; x < cnt.length; x++) {
            if (cnt[x] < 3) continue;
            var bt = -1, bc = 99;
            for (k = 0; k < S; k++) {
                if (!use[k] || (guard[k] && have(k, x) < 2)) continue;
                var h = have(k, x), need = 3 - h, ev = Math.max(0, need - free[k]), c = need + ev - (nearStone[k] ? 1.5 : 0);
                if (c < bc || (c === bc && !more[k])) { bc = c; bt = k; }
            }
            if (bt < 0) continue;
            var hb = have(bt, x), w = weight(x, 1000, 500 - 50 * Math.ceil(bc));
            if (free[bt] > 0) {
                for (k = 0; k < S; k++) {                                // đem món x vào quầy bt
                    if (k === bt || !use[k]) continue;
                    b = k * 3;
                    for (i = 0; i < 3; i++) if (f[b + i] === x) {
                        var pr = (hb === 2 ? w[0] : w[1]) - (have(k, x) === 2 ? 60 : 0) + (3 - free[k] === 1 && more[k] ? 20 : 0);
                        out.push([b + i, emptyAt(bt), pr]);
                        break;
                    }
                }
            } else {
                b = bt * 3;                                             // quầy bt chật: dời món lạ ra
                for (i = 0; i < 3; i++) if (f[b + i] !== x) add(b + i, dest(f[b + i], bt), w[1] - 50);
            }
        }
        // 2b. loại khách gọi đang lộ 2 món ở hai quầy: dồn về một chỗ
        if (ft) for (var key2 in ft) {
            x = +key2;
            if (cnt[x] !== 2) continue;
            var at = [];
            for (k = 0; k < S; k++) if (use[k] && have(k, x) === 1) at.push(k);
            if (at.length !== 2) continue;
            for (var j = 0; j < 2; j++) {
                var from = at[j], to = at[1 - j];
                if (!free[to] || to === dig || guard[to]) continue;
                b = from * 3;
                for (i = 0; i < 3; i++) if (f[b + i] === x) { out.push([b + i, emptyAt(to), 380 + (free[to] === 2 ? 10 : 0)]); break; }
            }
        }
        // 3. đào quầy đã chọn
        if (dig != null) {
            b = dig * 3;
            var nd = 3 - free[dig];
            for (i = 0; i < 3; i++) if (f[b + i]) add(b + i, dest(f[b + i], dig), 200 - 30 * nd);
        }
        // 4. mọi nước (đáy)
        var mv = moves(lv, s, t);
        for (i = 0; i < mv.length; i++) out.push([mv[i][0], mv[i][1], 0]);
        return out;
    }

    /**
     * Nước bot chọn: ứng viên của plan + nhiễu, lấy cao nhất mà không quay lại thế cờ đã qua (seen: Set khoá, có thể
     * null); bot.slip = xác suất đi bừa một nước hợp lệ. Trả { m: [a, b], s: thế cờ mới, k: khoá, pr: ưu tiên gốc } hoặc null.
     */
    function pick(lv, s, t, bot, rnd, seen, mem, focus) {
        var cand = plan(lv, s, t, bot.smart, mem, focus), i;
        if (bot.slip && rnd() < bot.slip) {
            var mv = moves(lv, s, t);
            if (mv.length) { var r = mv[(rnd() * mv.length) | 0]; cand.push([r[0], r[1], 1e6]); }
        }
        for (i = 0; i < cand.length; i++) cand[i][3] = cand[i][2] + (bot.noise ? gauss(rnd) * bot.noise : 0);
        cand.sort(function (p, q) { return q[3] - p[3]; });
        for (i = 0; i < cand.length; i++) {
            var a = cand[i][0], d = cand[i][1];
            if (!s.f[a] || s.f[d] || ((a / 3) | 0) === ((d / 3) | 0)) continue;
            var c = clone(s);
            move(lv, c, a, d);
            var kk = key(lv, c);
            if (seen && seen.has(kk)) continue;
            return { m: [a, d], s: c, k: kk, pr: cand[i][2] };
        }
        return null;
    }

    // ---- khách ----------------------------------------------------------------------------------------------------
    /**
     * Số món mỗi loại còn trên bàn: v = đang lộ ở quầy dùng được, nx = ở lớp ngay sau của quầy dùng được, all = tổng.
     * Món ở lớp sau mà mặt trước CÙNG quầy đang có loại đó không tính vào nx: muốn thấy phải dời chính các bản đó ra
     * (màn 25 lúc cân bằng 27/10: khách gọi đúng loại kiểu này trên bàn gần kín, người giỏi qua 0%).
     */
    function typeInfo(lv, s) {
        var info = {}, S = lv.stalls.length;
        function rec(x) { return info[x] || (info[x] = { v: 0, nx: 0, all: 0 }); }
        for (var k = 0; k < S; k++) {
            var L = s.L[k], open = !locked(lv, s, k), i, li, b = k * 3;
            for (i = 0; i < 3; i++) { var x = s.f[b + i]; if (x) { rec(x).all++; if (open) rec(x).v++; } }
            for (li = s.li[k]; li < L.length; li++) for (i = 0; i < 3; i++) {
                var y = L[li][i];
                if (!y) continue;
                rec(y).all++;
                if (li === s.li[k] && open && s.f[b] !== y && s.f[b + 1] !== y && s.f[b + 2] !== y) rec(y).nx++;
            }
        }
        return info;
    }

    /**
     * Chọn n loại cho một đơn: chỉ loại còn đủ 3 món và chưa khách nào đang chờ, DỰA VÀO BÀN (anh 27/10: "trên bàn
     * đang không có kẹo nào mà yêu cầu thế thì khó quá" — bản trước bốc chung loại lộ 0 món + 3 món ở lớp sau). Nhóm:
     * 0 lộ đủ 3; 1 lộ 2, lớp sau bù đủ; 2 lộ 1, lớp sau bù đủ; 3 lộ ít nhất 1; 4 chưa lộ món nào nhưng lớp sau đủ 3;
     * 5 sâu hơn. Khách vội lấy nhóm 0 trước; khách khác bốc chung 0 + 1 rồi mới tới 2, 3, 4, 5.
     */
    function pickTypes(lv, s, o, n, ready) {
        var info = typeInfo(lv, s), taken = {}, pools = [[], [], [], [], [], []], out = [];
        o.seats.forEach(function (c) { if (c.need) c.need.forEach(function (x, i) { if (!c.got[i]) taken[x] = 1; }); });
        var xs = Object.keys(info).map(Number).sort(function (a, b) { return a - b; });
        xs.forEach(function (x) {
            var r = info[x];
            if (taken[x] || r.all < 3) return;
            var reach = r.v + r.nx;
            pools[r.v >= 3 ? 0 : r.v === 2 && reach >= 3 ? 1 : r.v === 1 && reach >= 3 ? 2 : r.v >= 1 ? 3
                  : reach >= 3 ? 4 : 5].push(x);
        });
        var order = ready ? [[0], [1], [2], [3], [4], [5]] : [[0, 1], [2], [3], [4], [5]];
        for (var g = 0; g < order.length && out.length < n; g++) {
            var pool = [];
            order[g].forEach(function (p) { pool = pool.concat(pools[p]); });
            while (pool.length && out.length < n) out.push(pool.splice((o.rnd() * pool.length) | 0, 1)[0]);
        }
        return out;
    }

    /** Số món đang bày ở các quầy không khoá (độ đông của bàn — thời gian tìm món). */
    function visibleItems(lv, s) {
        var n = 0;
        for (var k = 0; k < s.lk.length; k++) {
            if (s.lk[k] > 0) continue;
            for (var i = 0; i < 3; i++) if (s.f[k * 3 + i]) n++;
        }
        return n;
    }

    /**
     * Ước số nước để gom đủ bộ ba loại x từ thế cờ hiện tại: món đang bày 1 nước; nằm lớp sau = dọn mặt trước quầy đó
     * (số món đang có) + 1, sâu thêm mỗi lớp +3; nằm trong quầy khoá cộng 2 + 2 x số khoá còn lại; trừ số món đã nằm
     * sẵn chung một quầy; quầy gom đó chật thì cộng số món lạ phải dời ra; nằm trong quan tài +2 (chờ nắp mở).
     * Tối thiểu 2.
     */
    function estMoves(lv, s, x) {
        var cost = 0, best = 0, bestFree = 3;
        for (var k = 0; k < s.lk.length; k++) {
            var b = k * 3, lockC = s.lk[k] > 0 ? 2 + 2 * s.lk[k] : 0, here = 0, nf = 0, i;
            if (lv.stalls[k].shutter) lockC += 2;
            for (i = 0; i < 3; i++) { if (s.f[b + i]) nf++; if (s.f[b + i] === x) here++; }
            if (here) { cost += here * (1 + lockC); if (!lockC && here > best) { best = here; bestFree = 3 - nf; } }
            for (var li = s.li[k]; li < s.L[k].length; li++) for (i = 0; i < 3; i++)
                if (s.L[k][li][i] === x) cost += nf + 1 + 3 * (li - s.li[k]) + lockC;
        }
        if (best) cost += Math.max(0, (3 - best) - bestFree);
        return Math.max(2, cost - best);
    }

    function ordersInit(lv) {
        var cu = lv.customers;
        if (!cu || !cu.list || !cu.list.length) return null;
        return { list: cu.list, next: 0, seats: [], seatN: cu.seats || 1, mult: cu.mult || 1, rnd: rng(cu.seed || 1), totals: [],
                 freeAt: 0, clock: 0, served: 0, bonus: 0, fail: null, events: [] };
    }

    function startStage(lv, s, o, c) {
        var st = KINDS[c.kind].stages[c.stage];
        c.any = !!st.any;
        c.need = st.any ? [0] : pickTypes(lv, s, o, st.n, st.ready);
        c.got = c.need.map(function () { return false; });
        // kiên nhẫn = hệ số màn x hệ số kiểu khách x (giây phản ứng + giây/nước của người trung bình x số nước ước)
        var est = st.any ? 3 : 0, queue = 0;
        if (!st.any) c.need.forEach(function (x) { est += estMoves(lv, s, x); });
        o.seats.forEach(function (c2) {
            if (c2 !== c && c2.need) c2.need.forEach(function (x, i) { if (x && !c2.got[i]) queue += estMoves(lv, s, x); });
        });
        c.est = est;
        est += 0.5 * queue;
        c.total = c.left = o.mult * st.p * (HUMAN.react + (HUMAN.base + HUMAN.perItem * visibleItems(lv, s)) * est);
        // không hứa dài hơn giờ màn còn lại (anh 27/10): game ghi o.timeLeft trước mỗi lần gọi (có cả giờ thưởng / hồi
        // sinh); bot đo độ khó thì tính từ lv.time + quà khách - giờ đã trôi
        var rest = o.timeLeft != null ? o.timeLeft : (lv.time || 1e9) + o.bonus - o.clock;
        if (c.total > rest - 1) c.total = c.left = Math.max(3, rest - 1);
        o.totals.push(c.total);
        c.used = 0;
        return st.any || c.need.length > 0;
    }

    function leave(o, c, served) {
        o.seats.splice(o.seats.indexOf(c), 1);
        o.freeAt = o.clock + CUST_GAP;
        if (served) {
            o.served++;
            var g = KINDS[c.kind].gift;
            if (g) { o.bonus += g; o.events.push({ type: 'gift', c: c, v: g }); }
            o.events.push({ type: 'served', c: c });
        }
    }

    /** Khách tới khi còn ghế, đã qua CUST_GAP giây từ lần trống ghế và đủ số lần dọn `at`. */
    function spawn(lv, s, o) {
        while (o.seats.length < o.seatN && o.next < o.list.length && o.clock >= o.freeAt && s.m >= o.list[o.next].at && s.left) {
            var spec = o.list[o.next++], c = { kind: spec.kind, stage: 0, idx: o.next - 1 };
            o.seats.push(c);
            if (!startStage(lv, s, o, c)) { leave(o, c, false); continue; }
            o.events.push({ type: 'arrive', c: c });
            if (o.seats.length < o.seatN) o.freeAt = o.clock + 1.5;
        }
    }

    /** Trôi dt giây cho khách. Trả 'fail' nếu có khách hết kiên nhẫn (o.fail = khách đó). */
    function ordersTick(lv, s, o, dt) {
        o.clock += dt;
        for (var i = 0; i < o.seats.length; i++) {
            var c = o.seats[i], rate = KINDS[c.kind].accel ? 1 + c.used / c.total : 1;
            c.used += dt;
            c.left -= dt * rate;
            if (c.left <= 0) { o.fail = c; return 'fail'; }
        }
        spawn(lv, s, o);
        return null;
    }

    /** Một bộ ba loại x vừa dọn: giao cho khách đầu tiên đang cần đúng x, không ai cần thì cho khách dễ tính. */
    function ordersMatch(lv, s, o, x) {
        var hit = null, i, c;
        for (i = 0; i < o.seats.length && !hit; i++) {
            c = o.seats[i];
            var j = c.need.indexOf(x);
            if (!c.any && j >= 0 && !c.got[j]) { c.got[j] = true; hit = c; }
        }
        for (i = 0; i < o.seats.length && !hit; i++) {
            c = o.seats[i];
            if (c.any && !c.got[0]) { c.got[0] = true; c.need[0] = x; hit = c; }
        }
        for (i = 0; i < o.seats.length; i++) {
            c = o.seats[i];
            var wr = KINDS[c.kind].wrong;
            if (c !== hit && wr) {
                c.left -= wr;
                o.events.push({ type: 'wrong', c: c, v: wr });
                if (c.left <= 0) { o.fail = c; return 'fail'; }
            }
        }
        if (hit && hit.got.every(Boolean)) {
            hit.stage++;
            if (hit.stage < KINDS[hit.kind].stages.length && startStage(lv, s, o, hit)) o.events.push({ type: 'next', c: hit });
            else leave(o, hit, true);
        }
        spawn(lv, s, o);
        return null;
    }

    /** Loại các khách đang chờ (bot ưu tiên), picky = có khách khó tính đang chờ. */
    function ordersFocus(o) {
        if (!o || !o.seats.length) return null;
        var types = {}, picky = false, any = false;
        o.seats.forEach(function (c) {
            if (KINDS[c.kind].wrong) picky = true;
            c.need.forEach(function (x, i) { if (x && !c.got[i]) { types[x] = 1; any = true; } });
        });
        return any || picky ? { types: types, picky: picky } : null;
    }

    // ---- vật phẩm hỗ trợ (chỉ người chơi dùng; bot đo độ khó không dùng) ------------------------------------------
    // ref: có trong bản mẫu (tên + tác dụng theo cửa hàng phù thuỷ); không ref: đề xuất thêm. target: cần chạm gì.
    var BOOST = {
        broom: { icon: '🧹', name: 'Chổi bay', text: 'Xáo lại toàn bộ xiên đang bày trên các quầy mở.', ref: true },
        juice: { icon: '🫙', name: 'Nước quả dại', text: 'Cộng thêm 20 giây vào đồng hồ màn.', ref: true },
        ladle: { icon: '🥄', name: 'Muôi phép', text: 'Chạm 1 quầy: hút đủ bộ ba loại nhiều nhất ở quầy đó, xiên thừa đổi chỗ đi, dọn luôn.', ref: true, target: 'stall' },
        mortar: { icon: '🔨', name: 'Chày cối', text: 'Chạm 1 xiên: xoá sạch loại đó trên bàn, kể cả xiên nằm lớp sau.', ref: true, target: 'item' },
        hourglass: { icon: '⏳', name: 'Cát ngưng', text: 'Dừng đồng hồ màn và kiên nhẫn của khách trong 15 giây.' },
        key: { icon: '🗝️', name: 'Chìa xương', text: 'Chạm 1 ô đặc biệt: gỡ ngay tơ nhện / đá / xác ướp; quan tài thì giữ nắp mở 20 giây.', target: 'special' },
        tray: { icon: '🧺', name: 'Khay phụ', text: 'Thêm một quầy trống 3 ô ở cuối bàn tới hết màn.' }
    };

    function ownLayers(s) {
        if (!s.Lown) { s.L = s.L.map(function (L) { return L.map(function (r) { return r.slice(); }); }); s.Lown = true; }
    }

    function boostBroom(lv, s, t, rnd) {
        var pos = [], items = [];
        for (var k = 0; k < s.f.length / 3; k++) {
            if (!usable(lv, s, k, t)) continue;
            for (var i = 0; i < 3; i++) if (s.f[k * 3 + i]) { pos.push(k * 3 + i); items.push(s.f[k * 3 + i]); }
        }
        for (var j = items.length - 1; j > 0; j--) { var q = (rnd() * (j + 1)) | 0, tmp = items[j]; items[j] = items[q]; items[q] = tmp; }
        pos.forEach(function (p, n) { s.f[p] = items[n]; });
        return settle(lv, s);
    }

    function boostLadle(lv, s, k) {
        var b = k * 3, f = s.f, cnt = {}, x = 0, i, q;
        for (i = 0; i < 3; i++) if (f[b + i]) { cnt[f[b + i]] = (cnt[f[b + i]] || 0) + 1; if (!x || cnt[f[b + i]] > cnt[x]) x = f[b + i]; }
        if (!x) return null;
        var src = [];
        for (q = 0; q < f.length / 3; q++) {
            if (q === k) continue;
            for (i = 0; i < 3; i++) if (f[q * 3 + i] === x) src.push(['f', q * 3 + i]);
        }
        for (q = 0; q < s.L.length; q++) for (var li = s.li[q]; li < s.L[q].length; li++)
            for (i = 0; i < 3; i++) if (s.L[q][li][i] === x) src.push(['L', q, li, i]);
        var slots = [];
        for (i = 0; i < 3; i++) if (f[b + i] !== x) slots.push(b + i);
        if (src.length < slots.length) return null;
        ownLayers(s);
        slots.forEach(function (sl, n) {
            var p = src[n], y = f[sl];
            if (p[0] === 'f') f[p[1]] = y; else s.L[p[1]][p[2]][p[3]] = y;
            f[sl] = x;
        });
        return settle(lv, s);
    }

    function boostMortar(lv, s, x, at) {
        ownLayers(s);
        for (var p = 0; p < s.f.length; p++) if (s.f[p] === x) s.f[p] = 0;
        for (var q = 0; q < s.L.length; q++) for (var li = s.li[q]; li < s.L[q].length; li++)
            for (var i = 0; i < 3; i++) if (s.L[q][li][i] === x) s.L[q][li][i] = 0;
        // đếm như một bộ dọn ở quầy `at` (gỡ khoá, báo khách) nhưng không đẩy lớp của quầy đó
        s.m++;
        s.left -= 3;
        s.since = 0;
        var nb = neighbors(lv);
        for (var k = 0; k < s.lk.length; k++) {
            if (s.lk[k] <= 0) continue;
            if (lv.stalls[k].lock.kind !== 'stone' || (nb[k] && nb[k].indexOf(at) >= 0)) s.lk[k]--;
        }
        return [{ x: x, t: at }].concat(settle(lv, s));
    }

    function boostKey(lv, s, k, t) {
        if (s.lk[k] > 0) { s.lk[k] = 0; return true; }
        var sh = lv.stalls[k].shutter;
        if (sh) { sh.hold = t + 20; return true; }
        return false;
    }

    function boostTray(lv, s) {
        lv.stalls.push({ layers: [], extra: true });
        s.f.push(0, 0, 0);
        s.li.push(0);
        s.lk.push(0);
        s.L = s.L.slice();
        s.L.push([]);
    }

    // ---- bộ giải / bot --------------------------------------------------------------------------------------------
    /**
     * Tìm đường thắng (bỏ qua giờ, quan tài và khách): bot nhìn lớp sau chơi lại nhiều lần, nhiễu tăng dần (0, 6 ... 42).
     * (DFS có ghi nhớ đã thử: chỉ quay lui ở đáy cây nên kẹt mãi ở mấy nước đầu sai; tham lam chạy lại thắng được chính
     * những màn đó.) Có đường thắng là có bằng chứng bàn giải được. Giữ đường ngắn nhất. Trả { ok, tries, path }.
     */
    function solve(lv, tries, seed) {
        var rnd = rng(seed || 7), best = null, i;
        for (i = 0; i < tries; i++) {
            var r = run(lv, { smart: true, noise: (i % 8) * 6, spm: 0 }, rnd, { path: true });
            if (r.win && (!best || r.path.length < best.length)) best = r.path;
            if (best && i >= 15) break;
        }
        return { ok: !!best, tries: i, path: best };
    }

    function gauss(rnd) {
        var u = 1 - rnd(), v = rnd();
        return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
    }

    /**
     * Bot chơi một ván. bot = { smart, noise, slip, spm (giây/nước; 0 = bỏ qua giờ, quan tài, xác ướp quấn lại, khách) }.
     * opts = { path: ghi lại nước, orders: false để tắt khách }. Trả { win, why (stuck/loop/tabu/order), moves, time, path?, served }.
     */
    function run(lv, bot, rnd, opts) {
        opts = opts || {};
        var s = load(lv), t = 0, n = 0, cap = s.left * 3 + 40, path = opts.path ? [] : null, clock = !!(bot.spm || bot.base);
        var seen = new Set([key(lv, s)]), mem = {}, waited = 0, lastHit = 0;
        var o = clock && opts.orders !== false ? ordersInit(lv) : null;
        function end(win, why) {
            return { win: win, why: why, moves: n, time: t, path: path, served: o ? o.served : 0, bonus: o ? o.bonus : 0,
                     patience: o && o.totals.length ? o.totals.reduce(function (a, b) { return a + b; }, 0) / o.totals.length : 0 };
        }
        function pass(dt) {                                     // trôi dt giây; false nếu khách bỏ đi
            t += dt;
            if (!clock) return true;
            tickTime(lv, s, dt);
            return !(o && ordersTick(lv, s, o, dt) === 'fail');
        }
        if (o) ordersTick(lv, s, o, 0);
        while (s.left) {
            if (n >= cap) return end(false, 'loop');
            var mv = moves(lv, s, clock ? t : null);
            if (!mv.length) {
                if (!clock || !moves(lv, s, null).length) return end(false, 'stuck');
                if (!pass(1)) return end(false, 'order');        // chờ quan tài mở
                continue;
            }
            // bám đơn khách; 8 nước liền không ghép được bộ nào thì tạm bỏ đơn, dọn chỗ khác như người thật (màn 25 lúc
            // cân bằng 27/10: bot bám món khách gọi, xoay một quầy cả trăm nước trên bàn gần kín — người giỏi qua 0%)
            var focus = n - lastHit < 8 ? ordersFocus(o) : null;
            var p = pick(lv, s, clock ? t : null, bot, rnd, seen, mem, focus);
            // quan tài đang đóng mà chỉ còn nước tệ (hoặc mọi nước quay lại thế cũ): chờ như người chơi, đừng lấp quầy
            // khác (bản đầu bot đi tiếp nước tệ rồi kẹt / bỏ cuộc — thua vì bot chứ không vì màn)
            if (clock && (!p || p.pr < 150) && shutClosed(lv, t) && waited < 20) {
                waited++;
                if (!pass(1)) return end(false, 'order');
                continue;
            }
            if (!p) return end(false, 'tabu');
            waited = 0;
            seen.add(p.k);
            var x = s.f[p.m[0]], m0 = s.m;
            var dt = clock ? moveTime(bot, lv, s, p.pr >= 1000, rnd) : 0;
            if (!pass(dt)) return end(false, 'order');          // nước đi tốn dt giây rồi mới dọn
            var since = s.since;
            s = p.s;
            s.since = s.m > m0 ? 0 : since;
            if (clock) tickTime(lv, s, 0);
            if (path) path.push([p.m[0], p.m[1]]);
            if (opts.log) opts.log({ n: n, x: x, a: p.m[0], b: p.m[1], pr: p.pr, focus: focus, s: s, o: o, t: t, dig: mem.dig });
            n++;
            if (s.m > m0) lastHit = n;
            if (o && s.m > m0 && ordersMatch(lv, s, o, x) === 'fail') return end(false, 'order');
            if (s.left && !canProgress(lv, s)) return end(false, 'stuck');
        }
        return end(true, null);
    }

    function play(lv, bot, rnd, opts) { return run(lv, bot, rnd, opts); }

    /** Giây cho một nước: bot.spm cố định (kiểu cũ) hoặc base + perItem x số món đang bày; nước dọn hiển nhiên x0,7. */
    function moveTime(bot, lv, s, obvious, rnd) {
        if (!bot.base) return bot.spm * (0.7 + 0.6 * rnd());
        var t = (bot.base + bot.perItem * visibleItems(lv, s)) * (0.75 + 0.5 * rnd());
        return obvious ? t * 0.7 : t;
    }

    function rng(seed) {                                         // mulberry32
        var a = seed >>> 0;
        return function () {
            a = (a + 0x6D2B79F5) | 0;
            var q = Math.imul(a ^ (a >>> 15), 1 | a);
            q = (q + Math.imul(q ^ (q >>> 7), 61 | q)) ^ q;
            return ((q ^ (q >>> 14)) >>> 0) / 4294967296;
        };
    }

    var Core = {
        OBST: OBST, KINDS: KINDS, INTRO: INTRO, BOOST: BOOST, MUMMY_REWRAP: MUMMY_REWRAP, HUMAN: HUMAN, introCard: introCard,
        visibleItems: visibleItems, estMoves: estMoves, canProgress: canProgress,
        settle: settle, boostBroom: boostBroom, boostLadle: boostLadle, boostMortar: boostMortar, boostKey: boostKey,
        boostTray: boostTray,
        countItems: countItems, layout: layout, neighbors: neighbors, load: load, clone: clone, locked: locked,
        shutOpen: shutOpen, shutLeft: shutLeft, usable: usable, move: move, tickTime: tickTime, moves: moves, key: key,
        plan: plan, pick: pick, typeInfo: typeInfo, ordersInit: ordersInit, ordersTick: ordersTick,
        ordersMatch: ordersMatch, ordersFocus: ordersFocus, solve: solve, run: run, play: play, rng: rng
    };
    if (typeof module !== 'undefined' && module.exports) module.exports = Core;
    else root.SSCore = Core;
})(this);
