// FILE: src/jsGames/HopBox/HBDda.js
/**
 * Độ khó động (DDA) - viết lại DropEscape.Mvp.DifficultyController của Fluffy Drop. Không đụng cc.
 *
 *   var st = HBDda.state();                                 // lưu trong hồ sơ: { tag 0..-5, hit, miss }
 *   var r = HBDda.adjust(lv, st, level);                    // trước khi chơi: { lv (bản sao, có thể đã bớt 1 hố), removed: id | 0 }
 *   HBDda.record(st, lv, giây, dùngBooster, mànLặp);         // thắng xong: so với thời gian chuẩn của màn
 *
 * Luật (đúng gốc):
 * - Chỉ màn có cmp = 1 mới tính (LevelDifficultySnapshot.Compare). Chuẩn = tnb (không booster) hoặc tb (có booster);
 *   màn lặp x 95 % (level_standard_rate). Đạt = chuẩn > 0 và thời gian <= chuẩn (RecordDifficultyLevelResult_1 RVA 0x022E0BE0).
 * - 3 lần KHÔNG đạt liên tiếp -> tag - 1 (thấp nhất -5); 2 lần đạt liên tiếp -> tag + 1 (cao nhất 0)
 *   (ApplyDifficultyLevelResult RVA 0x022E0E38; ngưỡng = GameAbData.LevelAdjustEasier / LevelAdjustHarder = 3 / 2).
 * - Tag < 0 thì trước khi chơi bớt 1 hố: thử diện tích = offset - tag với offset theo thứ tự (0, -1, 1, -2, 2, -3, -4),
 *   diện tích hợp lệ 1..10, lấy hố đầu tiên (thứ tự cấu hình) bỏ được (ApplyLevelContentAdjust RVA 0x022E07E0,
 *   TryRemoveFirstAdjustablePieceByArea RVA 0x022E1...). DDA mở từ màn 19 (bảng mở tính năng).
 * - Hố bỏ được (CanRemoveDifficultyPiece_1 RVA 0x022DDE84): hố mục tiêu (không đá / thùng), đúng diện tích, không lớp trong,
 *   không mũi tên, không khoá, không cần chìa, không băng, không bí ẩn, không cửa một chiều, không ghép, không bị thùng phủ,
 *   không có sàn màu cùng màu, là hố DUY NHẤT của màu + sao đó, bớt bé không làm rỗng máy nhả nào (WouldEmptyAnyDispenser
 *   RVA 0x022E16C8). Bớt bé: RemoveCatsByColor RVA 0x022E13F0 - trên sân từ CUỐI danh sách, rồi từng máy nhả từ cuối hàng.
 * - KHÁC GỐC (vá): màn của mình có danh sách lv.dda = các hố mà bộ sinh đã chạy thử "bớt hố này + lời giải còn lại" vẫn thắng.
 *   Có danh sách thì chỉ bớt hố trong danh sách (gốc không kiểm, có thể bớt ra màn không giải được).
 * - TODO bớt hố khi bỏ cuộc chơi lại (TryQuitReduce RVA 0x022D... ) - chưa làm.
 */
var HBDda = (function () {
    var D = HBTune.dda;

    function state() { return { tag: 0, hit: 0, miss: 0 }; }

    function apply(st, reached) {
        if (reached) {
            st.miss = 0; st.hit++;
            if (D.harder > 0 && st.hit >= D.harder) { st.hit = 0; if (st.tag < D.tagMax) { st.tag++; } }
        } else {
            st.hit = 0; st.miss++;
            if (D.easier > 0 && st.miss >= D.easier) { st.miss = 0; if (st.tag > D.tagMin) { st.tag--; } }
        }
    }
    function record(st, lv, sec, usedBooster, looped) {
        if (!lv.cmp) { return null; }
        var target = usedBooster ? (lv.tb || 0) : (lv.tnb || 0);
        if (looped) { target = Math.floor(D.loopRate * target / 100); }
        var reached = target > 0 && sec <= target;
        apply(st, reached);
        return reached;
    }

    function clone(o) { return JSON.parse(JSON.stringify(o)); }
    function inGroup(lv, id) {
        var g, k;
        if (!lv.groups) { return false; }
        for (g = 0; g < lv.groups.length; g++) { for (k = 0; k < lv.groups[g].length; k++) { if (lv.groups[g][k] === id) { return true; } } }
        return false;
    }
    function catStar(c) { return c[3] ? 1 : 0; }
    function qColor(e) { return typeof e === 'number' ? e : e[0]; }
    function qStar(e) { return typeof e === 'number' ? 0 : (e[1] ? 1 : 0); }

    function canRemove(lv, p, area) {
        var i, n = 0, st = p.star ? 1 : 0;
        if (p.stone || p.crate || p.cells.length !== area || p.inner || p.arrow || p.lock || p.ice || p.mystery) { return false; }
        if (p.gates && p.gates.length) { return false; }
        if (inGroup(lv, p.id)) { return false; }
        if (lv.floors) { for (i = 0; i < lv.floors.length; i++) { if (lv.floors[i][2] === p.c) { return false; } } }
        for (i = 0; i < lv.pieces.length; i++) {
            var q = lv.pieces[i];
            if (!q.stone && !q.crate && q.c === p.c && (q.star ? 1 : 0) === st) { n++; }
        }
        if (n !== 1) { return false; }
        if (wouldEmpty(lv, p.c, st, p.need)) { return false; }
        if (lv.dda && lv.dda.indexOf(p.id) < 0) { return false; }
        return true;
    }
    // WouldEmptyAnyDispenser RVA 0x022E16C8
    function wouldEmpty(lv, c, star, cnt) {
        var i, k, onBoard = 0, rest, m;
        if (cnt < 1 || !lv.disp) { return false; }
        for (i = 0; i < lv.cats.length; i++) { if (lv.cats[i][2] === c && catStar(lv.cats[i]) === star) { onBoard++; } }
        rest = cnt - onBoard;
        if (rest <= 0) { return false; }
        for (i = 0; i < lv.disp.length; i++) {
            m = 0;
            for (k = 0; k < lv.disp[i].q.length; k++) { if (qColor(lv.disp[i].q[k]) === c && qStar(lv.disp[i].q[k]) === star) { m++; } }
            if (m > 0) {
                if (m <= rest && m === lv.disp[i].q.length) { return true; }
                rest -= m;
                if (rest <= 0) { return false; }
            }
        }
        return false;
    }
    // RemoveCatsByColor RVA 0x022E13F0 / 0x022E1C34: trên sân từ cuối danh sách, rồi từng máy nhả từ cuối hàng
    function removeCats(lv, c, star, cnt) {
        var i, k, left = cnt;
        for (i = lv.cats.length - 1; i >= 0 && left > 0; i--) {
            if (lv.cats[i][2] === c && catStar(lv.cats[i]) === star) { lv.cats.splice(i, 1); left--; }
        }
        for (i = 0; lv.disp && i < lv.disp.length && left > 0; i++) {
            for (k = lv.disp[i].q.length - 1; k >= 0 && left > 0; k--) {
                if (qColor(lv.disp[i].q[k]) === c && qStar(lv.disp[i].q[k]) === star) { lv.disp[i].q.splice(k, 1); left--; }
            }
        }
        return cnt - left;
    }
    function removePiece(lv, id) {
        var i, p = null;
        for (i = 0; i < lv.pieces.length; i++) { if (lv.pieces[i].id === id) { p = lv.pieces[i]; lv.pieces.splice(i, 1); break; } }
        if (!p) { return false; }
        removeCats(lv, p.c, p.star ? 1 : 0, p.need);
        if (lv.sol) {
            var s = [];
            for (i = 0; i < lv.sol.length; i++) { if (lv.sol[i][0] !== id) { s.push(lv.sol[i]); } }
            lv.sol = s;
        }
        return true;
    }
    // ApplyLevelContentAdjust RVA 0x022E07E0
    function adjust(lv, st, level) {
        if (level < D.start || !st || st.tag >= 0) { return { lv: lv, removed: 0 }; }
        var k, i, area;
        for (k = 0; k < D.offsets.length; k++) {
            area = D.offsets[k] - st.tag;
            if (area < D.areaMin || area > D.areaMax) { continue; }
            for (i = 0; i < lv.pieces.length; i++) {
                if (canRemove(lv, lv.pieces[i], area)) {
                    var out = clone(lv), id = lv.pieces[i].id;
                    removePiece(out, id);
                    return { lv: out, removed: id, area: area };
                }
            }
        }
        return { lv: lv, removed: 0 };
    }

    return { state: state, record: record, apply: apply, adjust: adjust, canRemove: canRemove, removePiece: removePiece,
        wouldEmpty: wouldEmpty };
})();
if (typeof module !== 'undefined' && module.exports) { module.exports = HBDda; }
