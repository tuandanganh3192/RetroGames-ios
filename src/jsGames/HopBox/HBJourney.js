// HBJourney - luật Treasure Journey (Fluffy Drop 1.22.0, MainLogic.JourneyNewDataManager) cho UI gọi. ES5 thuần, không phụ thuộc
// cocos. Bảng nạp từ res/HopBox/levels/journey.json (tools/hopbox/make-journey.js dựng từ config gốc - chỉ số liệu luật).
//
// Luật gốc (RVA libil2cpp arm64 1.22.0):
//  - Mở từ màn chính 28 (pack_tbcommon journey_level). Mỗi đợt 7 ngày; đợt p dùng chủ đề DefaultThemeOrder[(p-1) % 4] =
//    [2 desert, 1 wanju, 3 garden, 4 beach] (ResolveThemeId 0x02548B10).
//  - Mỗi chủ đề có bảng CỐ ĐỊNH 400 dòng (không phải "màn hiện tại - k"): dòng = (offset % 400 + nút - 1) % 400
//    (TryGetLevelRuntimeConfig 0x02544FB8). offset = con trỏ riêng của chủ đề: hết đợt, con trỏ += số nút đã tới
//    (AdvanceThemeLevelCursor 0x0254B898) -> lần sau gặp lại chủ đề đó thì chơi tiếp các dòng sau.
//  - Số nút / đợt: 80 (journey_level_less); đợt trước đi hết cả 80 nút thì người chơi thành "high activity" -> 100 nút
//    (journey_level_more) (GetConfiguredMaxLevel 0x02548C48; OnJourneyGameComplete đặt IsHighActivityUser).
//  - Giờ chuẩn mỗi nút = cột time của dòng; nhóm A/B "less" dùng cột time_less (~0,73 x) (TryGetLevelConfig 0x0254B5E4).
//  - Sao = theo tỉ lệ giờ CÒN LẠI: > 0,5 -> 3, > 0,25 -> 2, > 0 -> 1, hết giờ -> 0 sao nhưng KHÔNG thua, vẫn qua nút
//    (JourneyTimeItem.GetStarNum 0x02412C9C). Mỗi nút giữ sao tốt nhất; rương đếm sao TĂNG thêm (GetAddedStars).
//  - Rương: 20 mốc, mỗi mốc cần thêm star_i sao (thanh 4/4 rồi 2/6...), mở được xu + 1 "journey_note" (item 1402 - mảnh thư
//    Common_LetterChip_Token, nội dung journey_paper_1..60 hiện lần lượt) (GetBoxDisplayProgress 0x0254A520).
//  - Câu khen "You beat X%" (ResolveEncourageText 0x0254A368): vào lần đầu + 3 sao -> 99.9; vào lần đầu < 3 sao -> 90;
//    không phải lần đầu (đã vào trước / bấm chơi lại): 3 sao -> 95, 2 sao -> ngẫu nhiên [85, 91), 1 sao -> [80, 86),
//    0 sao -> [70, 81). "Lần đầu" = số lần vào nút đó = 0 lúc bắt đầu và chưa bấm chơi lại (OnGameStart / OnLevelRestart).
//
// Bàn của MÌNH: nút Journey dùng lại màn do bộ sinh của mình tạo, đúng số màn chính trong bảng (J1 desert = màn 16, J2 = 17
// Hard, J3 = 18). Số màn > số màn mình có thì quấn vào [21, maxLevel]; dòng âm (json ngoài chuỗi chính) dùng |json| rồi quấn.
// Giờ chuẩn giữ tỉ lệ giây / bé của gốc: giờ = bảng x bé màn mình / bé màn gốc (làm tròn 10 s, 60..900 s).
var HBJourney = (function () {
    'use strict';
    var T = null;

    function load(json) { T = json; return T; }
    function table() { return T; }
    // chủ đề của đợt p (1, 2, 3...): 'desert' | 'wanju' | 'garden' | 'beach'
    function themeOf(period) {
        var ord = T.themeOrder, id = ord[(Math.max(1, period) - 1) % ord.length], k;
        for (k in T.themeIds) { if (T.themeIds.hasOwnProperty(k) && T.themeIds[k] === id) { return k; } }
        return 'desert';
    }
    // số nút của đợt: highActivity = đợt trước đi hết số nút
    function perCycle(highActivity) { return highActivity ? T.perCycleMore : T.perCycle; }
    function isOpen(mainLevelDone) { return mainLevelDone >= T.open; }
    // dòng bảng của nút (1-based) với con trỏ chủ đề offset
    function rowIndex(theme, offset, node) {
        var n = T.themes[theme].length;
        return ((offset % n) + node - 1) % n;
    }
    // số màn của MÌNH cho số màn chính trong bảng
    function ourLevel(main, maxLevel) {
        var m = Math.abs(main);
        if (m <= maxLevel) { return m; }
        var lo = Math.min(21, maxLevel), span = Math.max(1, maxLevel - lo + 1);
        return lo + ((m - lo) % span);
    }
    function round10(s) { return Math.round(s / 10) * 10; }
    // nút Journey: { row, main (số màn gốc trong bảng), level (màn của mình), time (s), timeTable, timeLess }
    //  o.maxLevel: số màn mình có; o.ourCats(level): số bé (sân + máy nhả) màn của mình (để giữ tỉ lệ giây / bé), không có thì
    //  dùng giờ bảng; o.less: nhóm "less time"
    function node(theme, offset, nodeNo, o) {
        o = o || {};
        var i = rowIndex(theme, offset || 0, nodeNo), r = T.themes[theme][i];
        var lv = ourLevel(r[0], o.maxLevel || 150), base = o.less && r[2] > 0 ? r[2] : r[1], t = base;
        var oc = o.ourCats ? o.ourCats(lv) : 0;
        if (oc > 0 && r[3] > 0) { t = Math.max(60, Math.min(900, round10(base * oc / r[3]))); }
        return { row: i, main: r[0], level: lv, time: t, timeTable: r[1], timeLess: r[2] };
    }
    // sao theo giây còn lại / giờ chuẩn
    function stars(remaining, total) {
        var r = total > 0 ? remaining / total : 0;
        if (r <= 0) { return 0; }
        if (r <= T.stars[0]) { return 1; }
        if (r <= T.stars[1]) { return 2; }
        return 3;
    }
    // câu khen: { key, pct (chuỗi) }; rnd() trả [0, 1)
    function encourage(firstEnter, star, rnd) {
        var e = T.encourage, k, x;
        rnd = rnd || Math.random;
        for (k = 0; k < e.length; k++) {
            x = e[k];
            if (x.first !== !!firstEnter) { continue; }
            if (x.star !== -1 && x.star !== star) { continue; }
            if (x.pct) { return { key: x.key, pct: x.pct }; }
            return { key: x.key, pct: String(x.min + Math.floor(rnd() * (x.max - x.min))) };
        }
        return { key: 'journey_encourage_6', pct: '70' };
    }
    // rương: sao đã dồn (tổng sao tăng thêm của đợt) -> { index (mốc đang tới, 0-based), progress, target, rewards }
    function chest(theme, starsTotal) {
        var c = T.chests[theme], used = 0, i;
        for (i = 0; i < c.length; i++) {
            if (starsTotal - used < c[i][0]) { return { index: i, progress: starsTotal - used, target: c[i][0], rewards: c[i][1] }; }
            used += c[i][0];
        }
        var last = c[c.length - 1];
        return { index: c.length, progress: last[0], target: last[0], rewards: [] };
    }
    // các mốc vừa mở khi tổng sao đi từ a lên b: [{ index, rewards }]
    function chestsOpened(theme, a, b) {
        var c = T.chests[theme], used = 0, i, out = [];
        for (i = 0; i < c.length; i++) {
            used += c[i][0];
            if (used > a && used <= b) { out.push({ index: i, rewards: c[i][1] }); }
        }
        return out;
    }
    // hết đợt: con trỏ chủ đề mới = cũ + số nút đã tới (ít nhất 1)
    function nextOffset(offset, reached, maxNode) { return (offset || 0) + Math.max(1, Math.min(reached, maxNode)); }
    // sao tăng thêm khi chơi lại nút đã có sao (rương chỉ đếm phần tăng)
    function addedStars(oldBest, star) { return Math.max(0, star - (oldBest || 0)); }

    return { load: load, table: table, themeOf: themeOf, perCycle: perCycle, isOpen: isOpen, rowIndex: rowIndex, ourLevel: ourLevel,
        node: node, stars: stars, encourage: encourage, chest: chest, chestsOpened: chestsOpened, nextOffset: nextOffset,
        addedStars: addedStars };
})();
if (typeof module !== 'undefined' && module.exports) { module.exports = HBJourney; }
