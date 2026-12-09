// FILE: src/jsGames/HopBox/HBLevels.js
/**
 * Nạp màn Chick Carton từ res/HopBox/levels/ (sinh máy bởi tools/hopbox/gen-levels.js - KHÔNG sửa tay; lớp UI chỉ đọc).
 * Có index.json ({packs:[{file, from, to}]}) thì theo đó; chưa có thì quét danh sách tên gói biết trước (đợt 1:
 * levels_001_060.json). Mỗi gói {levels:[{id, ...}]} (định dạng ở docs/GAMES/HopBox.md).
 *
 *   HBLevels.get(level) -> { lv (bản sao, đã qua DDA), id (màn json), looped, dda } hoặc null
 * Hết màn (551 khi có gói 451_550): lặp từ 101 (DropCatAssetUtility.DefaultLoopStartLevel), bỏ màn giới thiệu phần tử (lv.intro); gói còn < 101 màn
 * (đợt 1) thì lặp từ 11 cho khỏi trắng màn.
 */
var HBLevels = (function () {
    var DIR = 'res/HopBox/levels/';
    // gói hiện có: 001_150 + 151_450 + 451_550 (Barricade, v6) -> vòng lặp 551 -> 101 (tự theo màn lớn nhất, roadmap.loop.after);
    // 001_060 / 061_150 / 001_450 = tên gói cũ (đợt 1-2), không còn trên đĩa thì bỏ qua
    var KNOWN = ['levels_001_060.json', 'levels_061_150.json', 'levels_151_450.json', 'levels_451_550.json', 'levels_001_150.json',
                 'levels_001_450.json'];
    var _byId = null, _max = 0;

    function readText(path) {
        if (HBLevels.readText) return HBLevels.readText(path);
        var fu = typeof jsb !== 'undefined' && jsb.fileUtils ? jsb.fileUtils : null;
        if (!fu) return '';
        if (fu.isFileExist && !fu.isFileExist(path)) return '';
        return fu.getStringFromFile(path) || '';
    }
    function readJson(path) {
        var t = readText(path);
        if (!t) return null;
        try { return JSON.parse(t); } catch (e) { cc.log('HBLevels: JSON hong ' + path + ': ' + e); return null; }
    }

    function load() {
        if (_byId) return;
        _byId = {}; _max = 0;
        var ix = readJson(DIR + 'index.json'), files = [], i, j;
        if (ix && ix.packs) for (i = 0; i < ix.packs.length; i++) files.push(ix.packs[i].file);
        else files = KNOWN;
        for (i = 0; i < files.length; i++) {
            var pk = readJson(DIR + files[i]);
            if (!pk || !pk.levels) continue;
            for (j = 0; j < pk.levels.length; j++) {
                var lv = pk.levels[j];
                if (!lv || !lv.id || _byId[lv.id]) continue;
                _byId[lv.id] = lv;
                if (lv.id > _max) _max = lv.id;
            }
        }
    }

    function count() { load(); return _max; }

    /**
     * Số màn json ứng với màn người chơi thấy (vòng lặp như gốc, fluffydrop/notes/NGHIEN-CUU.md "Hết màn"):
     * DropCatAssetUtility.GetLoopLevelConfigId (RVA 0x1235048) đi tuần tự từ 101 (DefaultLoopStartLevel) theo (màn - tổng - 1),
     * bỏ tập BuildLoopElementLevelSet = các màn GIỚI THIỆU phần tử (> 100: 110, 130, 150, 200 ... 450 - `lv.intro`).
     * Màn S + 1 (màn thử thứ 2 của Try It Early, `lv.trial`) không phải màn giới thiệu nên VẪN nằm trong vòng.
     */
    function indexFor(level) {
        load();
        if (level <= _max) return level;
        var s = _max >= 101 ? 101 : Math.min(11, _max), pool = [], k;
        for (k = s; k <= _max; k++) if (_byId[k] && !_byId[k].intro) pool.push(k);
        if (!pool.length) return _max;
        return pool[(level - _max - 1) % pool.length];
    }

    function clone(o) { return JSON.parse(JSON.stringify(o)); }

    /** Màn để chơi: bản sao + DDA (HBDda.adjust, chỉ từ màn 19, bỏ hố an toàn trong lv.dda). */
    function get(level, ddaState) {
        load();
        var id = indexFor(level), src = _byId[id];
        if (!src) return null;
        var lv = clone(src), removed = 0;
        if (typeof HBDda !== 'undefined' && ddaState) {
            try {
                var r = HBDda.adjust(lv, ddaState, level);
                if (r && r.removed) { lv = r.lv; removed = r.removed; }
            } catch (e) { cc.log('HBLevels: DDA loi ' + e); }
        }
        return { lv: lv, id: id, looped: id !== level, dda: removed };
    }

    function reset() { _byId = null; _max = 0; }

    return { get: get, count: count, indexFor: indexFor, reset: reset, readText: null };
})();
if (typeof module !== 'undefined' && module.exports) { module.exports = HBLevels; }
