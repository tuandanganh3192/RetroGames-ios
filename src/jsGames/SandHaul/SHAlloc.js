// FILE: src/jsGames/SandHaul/SHAlloc.js
/**
 * Chia màu cát + hạn ngạch hạt cho xe (GR 3.3-3.5, AUDIT mục H #72-83) — viết lại từ allocator.gd của Sand Haulers.
 * Bất biến: tổng hạn ngạch màu c = số hạt màu c; mỗi màu ≥ 1 xe; mỗi xe có ghế > 0 nhận đúng một (màu, hạn ngạch ≥ 1).
 * Tất định với cùng đầu vào. Không đụng cc.
 *
 *   var fm = SHAlloc.frontMid(picIds, 128, 96, 2, 10, 30);          // [front Int32Array(256), mid Int32Array(256)]
 *   var r = SHAlloc.allocate(counts, vehicles, fm[0], fm[1], forcedBox, forcedColor, special, rng);
 *   r.assign[id] = [màu, hạn ngạch]; SHAlloc.check(counts, vehicles, r) -> [] khi đúng
 * counts: Int32Array(256) số hạt mỗi màu; vehicles: [{id, bullet (= số ghế), step (RealOutStep)}] theo thứ tự bố cục.
 */
var SHAlloc = (function () {
    /** _computeFrontMidSandCounts (GR 3.5): hạt 10 % / 10-30 % sát ray nhất (quét từ hàng ĐÁY lên, trọng số s²). */
    function frontMid(data, w, h, s, fpIn, mpIn) {
        var weight = s * s, nTotal = 0, i;
        for (i = 0; i < data.length; i++) if (data[i] > 0) nTotal += weight;
        var fp = Math.min(100, Math.max(1, fpIn)), mp = Math.min(100, Math.max(fp + 1, mpIn));
        var fEnd = Math.floor(fp * nTotal / 100), mEnd = Math.floor(mp * nTotal / 100);
        var front = new Int32Array(256), mid = new Int32Array(256), pos = 0;
        for (var y = h - 1; y >= 0 && pos < mEnd; y--) {
            for (var x = 0; x < w; x++) {
                var c = data[y * w + x];
                if (!c) continue;
                var a = pos, b = pos + weight;
                pos = b;
                var nf = Math.max(0, Math.min(b, fEnd) - a), nm = Math.max(0, Math.min(b, mEnd) - Math.max(a, fEnd));
                if (nf > 0) front[c] += nf;
                if (nm > 0) mid[c] += nm;
                if (pos >= mEnd) break;
            }
        }
        return [front, mid];
    }

    function anyPos(a) { for (var i = 1; i < 256; i++) if (a[i] > 0) return true; return false; }

    function swap(a, b) {
        var c = a.color; a.color = b.color; b.color = c;
        var m = a.amount; a.amount = b.amount; b.amount = m;
    }

    /** Xe v được nhường (màu, lượng) khi: không thuộc step-1, hoặc màu không được bảo vệ, hoặc step-1 vẫn giữ đủ. */
    function keepsCover(v, s1, prot) {
        if (!(prot[v.color] > 0)) return true;
        var cover = 0, inS1 = false;
        for (var i = 0; i < s1.length; i++) {
            if (s1[i].id === v.id) inS1 = true;
            if (s1[i].color === v.color) cover += s1[i].amount;
        }
        return !inS1 || cover - v.amount >= prot[v.color];
    }

    /** Front / mid (GR 3.5, AUDIT #80): màu c của lớp phải nằm trên xe `near` tới hist[c] hạt; đổi với donor đầu tiên. */
    function fix(hist, near, donors, s1, prot, growProt) {
        var cols = [], c, k, i;
        for (c = 1; c < 256; c++) if (hist[c] > 0) cols.push(c);
        cols.sort(function (a, b) { return hist[b] - hist[a] || a - b; });
        for (k = 0; k < cols.length; k++) {
            c = cols[k];
            for (var guard = 0; guard < 64; guard++) {
                var have = 0;
                for (i = 0; i < near.length; i++) if (near[i].color === c) have += near[i].amount;
                if (have >= hist[c]) break;
                var donor = null, tgt = null;
                for (i = 0; i < donors.length; i++) {
                    if (donors[i].color === c && keepsCover(donors[i], s1, prot)) { donor = donors[i]; break; }
                }
                for (i = 0; i < near.length; i++) {
                    var v = near[i];
                    if (v.color !== c && keepsCover(v, s1, prot) && (tgt === null || v.amount < tgt.amount)) tgt = v;
                }
                if (donor === null || tgt === null) break;
                swap(donor, tgt);
            }
            if (growProt) prot[c] = hist[c];
        }
    }

    /**
     * SandBusCarAllocator::allocate (GR 3.4). Trả {success, error, assign: {id: [màu, lượng]}}.
     * special = xáo ngẫu nhiên cặp (màu, lượng) kiểu nhóm 44 (không dùng ở g29); rng chỉ cần khi special.
     */
    function allocate(counts, vehicles, front, mid, forcedBox, forcedColor, special, rng) {
        var res = { success: false, error: '', assign: {} }, c, i, v;
        var C = [], S = 0;
        for (c = 1; c < 256; c++) if (counts[c] > 0) { C.push(c); S += counts[c]; }
        if (!C.length) { res.error = 'no sand colors'; return res; }
        var V = [];
        for (i = 0; i < vehicles.length; i++) {
            var src = vehicles[i];
            if (src.id < 1) { res.error = 'invalid vehicle boxId'; return res; }
            if (src.bullet > 0) V.push({ id: src.id, bullet: src.bullet, step: src.step || 999, color: 0, amount: 0, rem: 0, gi: 0 });
        }
        if (V.length < C.length) { res.error = 'fewer vehicles than sand colors'; return res; }
        V.sort(function (a, b) { return b.bullet - a.bullet || a.id - b.id; });
        var B = 0;
        for (i = 0; i < V.length; i++) B += Math.max(1, V[i].bullet);
        C.sort(function (a, b) { return counts[b] - counts[a] || a - b; });
        var target = {}, assigned = {}, groups = {};
        for (i = 0; i < C.length; i++) {
            c = C[i];
            target[c] = B * counts[c] / S;
            assigned[c] = 0;
            groups[c] = [];
        }
        // pha 1: màu C[i] <- xe V[i] (xe to nhất <-> nhiều cát nhất); pha 2: xe còn lại -> màu thiếu nhiều nhất
        for (i = 0; i < V.length; i++) {
            v = V[i];
            var col;
            if (i < C.length) col = C[i];
            else {
                var best = C[0];
                for (var j = 0; j < C.length; j++) {
                    c = C[j];
                    if (c === best) continue;
                    var dc = target[c] - assigned[c], db = target[best] - assigned[best];
                    if (Math.abs(dc - db) > 1e-6) { if (dc > db) best = c; }
                    else if (counts[c] > counts[best] || (counts[c] === counts[best] && c < best)) best = c;
                }
                col = best;
            }
            assigned[col] += Math.max(1, v.bullet);
            groups[col].push(v);
            v.color = col;
        }
        // pha 3: chia hạt của mỗi màu cho các xe của nó (sàn, tối thiểu 1, -1 ở q lớn nhất, dư +1 theo phần lẻ)
        for (var ci = 0; ci < C.length; ci++) {
            c = C[ci];
            var g = groups[c], Sc = counts[c];
            if (g.length === 1) { g[0].amount = Sc; continue; }
            var Bc = 0, sum = 0, gi = 0;
            for (i = 0; i < g.length; i++) Bc += Math.max(1, g[i].bullet);
            for (i = 0; i < g.length; i++) {
                v = g[i];
                var q = Sc * Math.max(1, v.bullet) / Bc;
                v.amount = Math.max(1, Math.floor(q));
                v.rem = q - Math.floor(q);
                v.gi = gi++;
                sum += v.amount;
            }
            var guard = 0;
            while (sum > Sc && guard < 1000000) {
                guard++;
                var m = null;
                for (i = 0; i < g.length; i++) {
                    v = g[i];
                    if (v.amount > 1 && (m === null || v.amount > m.amount || (v.amount === m.amount && v.bullet > m.bullet))) m = v;
                }
                if (m === null) break;
                m.amount--;
                sum--;
            }
            var order = g.slice();
            order.sort(function (a, b) { return (b.rem - a.rem) || (a.gi - b.gi); });
            var k = 0;
            while (sum < Sc) { order[k % order.length].amount++; sum++; k++; }
        }
        if (special) {
            var pairs = [];
            for (i = 0; i < V.length; i++) pairs.push([V[i].color, V[i].amount]);
            for (i = pairs.length - 1; i > 0; i--) {
                var jj = rng.int(0, i), t = pairs[i];
                pairs[i] = pairs[jj];
                pairs[jj] = t;
            }
            for (i = 0; i < V.length; i++) { V[i].color = pairs[i][0]; V[i].amount = pairs[i][1]; }
        } else if (anyPos(front) || anyPos(mid)) {
            var s1 = [], s2 = [], far = [];
            for (i = 0; i < V.length; i++) {
                var st = V[i].step >= 1 ? V[i].step : 999;
                if (st === 1) s1.push(V[i]); else if (st === 2) s2.push(V[i]); else far.push(V[i]);
            }
            // front -> xe step-1 (donor: step 2 rồi xa hơn); mid -> xe step-2 (donor: xa hơn rồi step 1). Map bảo vệ
            // front {màu: hạt} (AUDIT #80 [suy luận từ chữ ký hàm]): đổi không được làm step-1 tụt dưới số front.
            var prot = new Int32Array(256);
            fix(front, s1, s2.concat(far), s1, prot, true);
            var protAll = new Int32Array(256);
            for (c = 1; c < 256; c++) protAll[c] = front[c];
            fix(mid, s2, far.concat(s1), s1, protAll, false);
        }
        // ép màu màn hướng dẫn: xe hợp lệ đầu tiên mang màu front nhiều nhất (đổi với xe cùng màu lượng gần nhất)
        if (forcedBox > 0 && forcedColor > 0) {
            var fb = null, bestV = null;
            for (i = 0; i < V.length; i++) if (V[i].id === forcedBox) fb = V[i];
            if (fb !== null && fb.color !== forcedColor) {
                for (i = 0; i < V.length; i++) {
                    v = V[i];
                    if (v.color === forcedColor && v !== fb &&
                        (bestV === null || Math.abs(v.amount - fb.amount) < Math.abs(bestV.amount - fb.amount))) bestV = v;
                }
                if (bestV !== null) swap(fb, bestV);
            }
        }
        for (i = 0; i < V.length; i++) res.assign[V[i].id] = [V[i].color, V[i].amount];
        res.success = true;
        return res;
    }

    /** Danh sách bất biến bị vi phạm (rỗng = đúng). */
    function check(counts, vehicles, result) {
        var errs = [], c;
        if (!result.success) { errs.push('allocation failed: ' + result.error); return errs; }
        var sums = new Int32Array(256), per = new Int32Array(256);
        for (var i = 0; i < vehicles.length; i++) {
            var v = vehicles[i];
            if (v.bullet <= 0) continue;
            var a = result.assign[v.id];
            if (!a) { errs.push('vehicle ' + v.id + ' unassigned'); continue; }
            if (a[1] < 1) errs.push('vehicle ' + v.id + ' quota < 1');
            if (!(counts[a[0]] > 0)) errs.push('vehicle ' + v.id + ' has colour ' + a[0] + ' not in picture');
            sums[a[0]] += a[1];
            per[a[0]]++;
        }
        for (c = 1; c < 256; c++) {
            if (!(counts[c] > 0)) continue;
            if (sums[c] !== counts[c]) errs.push('colour ' + c + ': quota sum ' + sums[c] + ' != grains ' + counts[c]);
            if (per[c] < 1) errs.push('colour ' + c + ' has no hauler');
        }
        return errs;
    }

    return { frontMid: frontMid, allocate: allocate, check: check };
})();
