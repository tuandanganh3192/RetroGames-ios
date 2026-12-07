// FILE: src/jsGames/HopBox/HBBoost.js
/**
 * Booster (logic) - viết lại MvpLevelRuntime.TryApplyMagnet / Claw / Shrinker của Fluffy Drop. Không đụng cc.
 *
 *   HBBoost.canMagnet(b, pi) / HBBoost.magnet(b, pi)          chạm 1 hố -> hút đủ số bé còn thiếu của LỚP HIỆN TẠI
 *   HBBoost.canClaw(b, ci) / HBBoost.claw(b, ci)              chạm 1 bé trên sân -> vào hố hợp lệ còn thiếu ít nhất
 *   HBBoost.canClawDisp(b, d) / HBBoost.clawDisp(b, d)        chạm máy nhả -> bé đầu hàng như trên
 *   HBBoost.canShrink(b, pi, lv) / HBBoost.shrink(b, pi, x, y, lv)  thu hố còn 1 ô tại ô chạm, giữ số đã nuốt
 *   Không có Hint: gốc tắt cứng nút (khay 3 ô), anh chốt bỏ. Solver chỉ dùng dò kẹt ("Help me").
 * Tất cả trả true khi booster có tác dụng (chỉ khi đó mới trừ 1 lượt). Sự kiện lấy ở board.drain().
 */
var HBBoost = (function () {

    // CanToolConsumeIntoPiece RVA 0x022C9E14: hố mục tiêu, không khoá, không băng, không bí ẩn, chưa xong, không chờ tách lớp
    function toolTarget(b, i) {
        return !b.rem[i] && b.beh[i] === 0 && !b.locked(i) && !b.frozen(i) && b.myst[i] < 1 && !b.isComplete(i) && !b.wait[i];
    }
    // CanUseCatForPiece RVA 0x022CB068: cùng màu HIỆN TẠI của hố và cùng trạng thái sao
    function useCat(b, i, color, star) { return color === b.color(i) && (star ? 1 : 0) === b.star[i]; }
    // ResolveToolConsumeCellForSequence RVA 0x022CB0D4: ô của hố bé bay vào (chỉ là chỗ hiển thị + chỗ tính hố khoá gần nhất)
    function toolCell(b, i, seq) {
        var cs = b.cells[i], c = cs[seq % cs.length];
        return (b.py[i] + c[1]) * b.w + b.px[i] + c[0];
    }
    function after(b) { if (b.opts.immediateDispenser) { b.flushPending(); } }

    // ---- Magnet (CanApplyMagnetToPiece RVA 0x022C9D30, TryApplyMagnetToPiece RVA 0x022C9FE8)
    // (hố bị thùng phủ không có view -> không chạm được: CreatePieces bỏ qua; lõi chặn luôn)
    function canMagnet(b, i) {
        if (i < 0 || b.rem[i] || b.covered(i)) { return false; }
        if (b.frozen(i) || b.locked(i)) { return true; }
        return toolTarget(b, i) && b.requiredNow(i) - b.consumedNow(i) > 0;
    }
    function magnet(b, i) {
        if (!canMagnet(b, i)) { return false; }
        if (b.frozen(i)) { return magnetFrozen(b, i); }
        if (b.locked(i)) { return magnetLocked(b, i); }
        var need = b.requiredNow(i) - b.consumedNow(i);
        if (need < 1) { return false; }
        var wasInner = b.innerActive(i), picked = [], k, taken = 0, seq = 0, d, q, idx, e, changed = [], stop = false;
        b.beginBatch();
        // 1) bé trên sân theo thứ tự danh sách Cats, đủ số còn thiếu
        for (k = 0; k < b.C && picked.length < need; k++) {
            if (b.calive[k] && !b.cpin[k] && useCat(b, i, b.cc[k], b.cstar[k])) { picked.push(k); }   // CanUseCatForPiece: không pinata
        }
        for (k = 0; k < picked.length; k++) {
            if (b.rem[i] || b.isComplete(i)) { break; }
            b.finalize(i, picked[k], toolCell(b, i, seq++), true, -1, -1);
            taken++;
            if (wasInner && !b.innerActive(i)) { stop = true; break; }   // lớp trong vừa xong: dừng (chỉ lấp lớp hiện tại)
        }
        // 2) máy nhả: bé KHỚP ĐẦU TIÊN ở bất kỳ chỗ nào trong hàng (DispenserModel.TryTakeFirstMatch)
        if (!stop && !b.rem[i] && !(wasInner && !b.innerActive(i))) {
            need = b.requiredNow(i) - b.consumedNow(i);
            for (d = 0; d < b.D && need > 0 && !stop; d++) {
                while (need > 0 && !b.rem[i] && !b.isComplete(i)) {
                    q = b.dq[d]; idx = -1;
                    for (k = b.dhead[d]; k < q.length; k++) {
                        if (b.dtake[d] && b.dtake[d][k]) { continue; }
                        if (useCat(b, i, q[k].c, q[k].star)) { idx = k; break; }
                    }
                    if (idx < 0) { break; }
                    e = q[idx];
                    if (idx === b.dHead(d)) { b.dhead[d] = idx + 1; }
                    else { if (!b.dtake[d]) { b.dtake[d] = []; } b.dtake[d][idx] = 1; }
                    if (changed.indexOf(d) < 0) { changed.push(d); }
                    b.finalize(i, -1, toolCell(b, i, seq++), false, d, idx, e);
                    taken++; need--;
                    if (wasInner && !b.innerActive(i)) { stop = true; break; }
                }
            }
        }
        b.endBatch();
        if (!taken) { return false; }
        // EnqueueFollowUpDispenserCollects RVA 0x022CB... : máy bị rút thì tìm lại hố kề nhận bé đầu hàng mới
        for (k = 0; k < changed.length; k++) { b.enqueueBestAdjacent(changed[k]); }
        after(b);
        if (b.opts.events) { b.ev.push({ t: 'tool', k: 'magnet', p: i, n: taken }); }
        return true;
    }
    // TryApplyMagnetToFrozenPiece RVA 0x022CA738: phá hết băng (TryUnlockIce)
    function magnetFrozen(b, i) {
        b.iprog[i] = b.iceInit[i];
        if (b.opts.events) { b.ev.push({ t: 'ice', p: i, left: 0, open: true }); b.ev.push({ t: 'tool', k: 'magnet', p: i, n: 0 }); }
        b.enqueueAdjacentForPiece(i);
        after(b);
        return true;
    }
    // TryApplyMagnetToLockedPiece RVA 0x022CA91C: kéo chìa từ bé mang chìa cùng màu (trên sân trước, rồi máy nhả; bé ở lại,
    // chỉ mất chìa), hết bé mang chìa thì đẩy thẳng tiến độ khoá tới khi mở
    function magnetLocked(b, i) {
        var col = b.lockC[i], k, d, q, got = 0;
        while (b.locked(i)) {
            var found = false;
            for (k = 0; k < b.C && !found; k++) {
                if (b.calive[k] && b.ckey[k] === col) { b.ckey[k] = -1; found = true; }
            }
            for (d = 0; d < b.D && !found; d++) {
                q = b.dq[d];
                for (k = b.dhead[d]; k < q.length; k++) {
                    if (!(b.dtake[d] && b.dtake[d][k]) && q[k].key === col) { q[k] = { c: q[k].c, star: q[k].star, key: -1 }; found = true; break; }
                }
            }
            b.kgot[i]++;
            got++;
            if (b.opts.events) { b.ev.push({ t: 'key', p: i, x: b.px[i], y: b.py[i], left: b.keysNeed[i] - b.kgot[i], open: !b.locked(i), tool: 1 }); }
        }
        b.enqueueAdjacentForPiece(i);
        after(b);
        if (b.opts.events) { b.ev.push({ t: 'tool', k: 'magnet', p: i, n: 0 }); }
        return got > 0;
    }

    // ---- Claw (CanApplyClawToCat RVA 0x022CBA4C, TryResolveBestClawTargetPiece RVA 0x022CBB04, TryApplyClawToCat RVA 0x022CBD1C)
    function clawTarget(b, color, star) {
        var i, r, best = -1, br = 0x7fffffff;
        for (i = 0; i < b.P; i++) {
            if (!toolTarget(b, i) || !useCat(b, i, color, star)) { continue; }
            r = b.requiredNow(i) - b.consumedNow(i);
            if (r <= 0) { continue; }
            if (best < 0 || r < br || (r === br && b.pid[i] < b.pid[best])) { best = i; br = r; }
        }
        return best;
    }
    // CanApplyClawToCat: không pinata; bé dưới thùng không có view (không chạm được)
    function canClaw(b, c) {
        return c >= 0 && b.calive[c] === 1 && !b.cpin[c] && b.catCover[c] < 0 && clawTarget(b, b.cc[c], b.cstar[c]) >= 0;
    }
    function claw(b, c) {
        if (!canClaw(b, c)) { return false; }
        var t = clawTarget(b, b.cc[c], b.cstar[c]);
        b.beginBatch();
        b.finalize(t, c, toolCell(b, t, 0), true, -1, -1);
        b.endBatch();
        after(b);
        if (b.opts.events) { b.ev.push({ t: 'tool', k: 'claw', p: t, cat: c }); }
        return true;
    }
    // CanApplyClawToCardBox RVA 0x022CBC54 / TryApplyClawToCardBox RVA 0x022CC5F4: bé đầu hàng máy nhả
    function canClawDisp(b, d) {
        var k = d >= 0 && d < b.D ? b.dHead(d) : -1;
        return k >= 0 && clawTarget(b, b.dq[d][k].c, b.dq[d][k].star) >= 0;
    }
    function clawDisp(b, d) {
        if (!canClawDisp(b, d)) { return false; }
        var k = b.dHead(d), e = b.dq[d][k], t = clawTarget(b, e.c, e.star);
        b.dhead[d] = k + 1;
        b.beginBatch();
        b.finalize(t, -1, toolCell(b, t, 0), false, d, k, e);
        b.endBatch();
        b.enqueueBestAdjacent(d);
        after(b);
        if (b.opts.events) { b.ev.push({ t: 'tool', k: 'claw', p: t, d: d }); }
        return true;
    }

    // ---- Shrinker (CanApplyShrinkerToPiece RVA 0x022CC354, TryApplyShrinkerToPiece RVA 0x022CC424, PieceModel.ApplyShrinkAtCell
    // RVA 0x022CF960): hố > 1 ô, không phải thùng; hố đá chỉ khi màn > 149. Hố còn 1 ô tại ô chạm, bỏ cửa một chiều, BỎ MŨI TÊN
    // (Constraint = 0), giữ số đã nuốt / số cần, tách nhóm ghép.
    function canShrink(b, i, level) {
        if (i < 0 || b.rem[i] || b.area(i) <= 1 || b.beh[i] === 2 || b.covered(i)) { return false; }
        return b.beh[i] !== 1 || level >= HBTune.rules.shrinkStoneLevel;
    }
    function shrink(b, i, x, y, level) {
        if (!canShrink(b, i, level)) { return false; }
        var lx = x - b.px[i], ly = y - b.py[i], cs = b.cells[i], k, inside = false;
        for (k = 0; k < cs.length; k++) { if (cs[k][0] === lx && cs[k][1] === ly) { inside = true; } }
        if (!inside) { return false; }
        if (b.grp[i] >= 0) { b.releaseGroup(b.grp[i]); }   // ReleaseCombinedGroupIfNeeded
        b.unreg(i);
        b.px[i] = x; b.py[i] = y;
        b.cells[i] = [[0, 0]];
        b.gates[i] = null;
        b.arrow[i] = 0;
        b.shrunk[i] = 1;
        b.reg(i);
        if (b.G) { b.refreshRaised(false); }   // ô hố vừa bỏ trống trên dải gai hết lượt thì dựng
        if (b.opts.events) { b.ev.push({ t: 'tool', k: 'shrinker', p: i, x: x, y: y }); }
        return true;
    }

    return {
        canMagnet: canMagnet, magnet: magnet,
        canClaw: canClaw, claw: claw, canClawDisp: canClawDisp, clawDisp: clawDisp,
        canShrink: canShrink, shrink: shrink,
        clawTarget: clawTarget
    };
})();
if (typeof module !== 'undefined' && module.exports) { module.exports = HBBoost; }
