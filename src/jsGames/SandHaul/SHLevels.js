// FILE: src/jsGames/SandHaul/SHLevels.js
/**
 * Nạp màn từ res/SandHaul/levels/ (sinh bằng tools/sandhaul/convert_levels.py từ Sand Haulers — KHÔNG sửa tay):
 *   index.json  {v, count, packs: [{file, from, to}], missing}
 *   pack_NNN.json {v, levels: [{id, name, pic, cs, tut, rows?, park: {w, h, c}, ref: {w, h, c}, ref_bot?}], pics: {key: {w, h, pal, rle}}}
 *   (cs = hạt / cạnh pixel tranh, rows = tầm hút riêng của màn — đường cong độ khó tools/sandhaul/curve.json, 15/11)
 * Gói nạp lười lần đầu cần (jsb.fileUtils.getStringFromFile), parse một lần rồi giữ. Tranh giải mã một lần mỗi phiên.
 *
 *   SHLevels.count()          số màn có
 *   SHLevels.get(n)           {lv, pic} | null; pic = {w, h, data Uint8Array (id, hàng 0 trên), pal [[r,g,b]] (pal[k] = id k+1),
 *                             counts Int32Array(256) số pixel mỗi id}
 * Harness node gán SHLevels.readText = function (path) {...} trước khi gọi.
 */
var SHLevels = (function () {
    var DIR = 'res/SandHaul/levels/';
    var _index = null, _packs = {}, _pics = {};

    function readText(path) {
        if (SHLevels.readText) return SHLevels.readText(path);
        var fu = typeof jsb !== 'undefined' && jsb.fileUtils ? jsb.fileUtils : null;
        if (!fu) return '';
        if (fu.isFileExist && !fu.isFileExist(path)) return '';
        return fu.getStringFromFile(path) || '';
    }

    function readJson(path) {
        var t = readText(path);
        if (!t) return null;
        try { return JSON.parse(t); } catch (e) { if (typeof cc !== 'undefined' && cc.log) cc.log('SHLevels: JSON hong ' + path + ': ' + e); return null; }
    }

    function index() {
        if (!_index) _index = readJson(DIR + 'index.json') || { count: 0, packs: [] };
        return _index;
    }

    var B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/', _b64 = null;
    function b64decode(s) {
        if (!_b64) { _b64 = {}; for (var k = 0; k < 64; k++) _b64[B64.charAt(k)] = k; }
        var out = [], buf = 0, bits = 0;
        for (var i = 0; i < s.length; i++) {
            var v = _b64[s.charAt(i)];
            if (v === undefined) continue;          // '=' / xuống dòng
            buf = (buf << 6) | v;
            bits += 6;
            if (bits >= 8) { bits -= 8; out.push((buf >> bits) & 255); }
        }
        return out;
    }

    function decodePic(key, p) {
        var n = p.w * p.h, data = new Uint8Array(n), raw = b64decode(p.rle), pos = 0, counts = new Int32Array(256), i, k;
        for (k = 0; k + 1 < raw.length; k += 2) {
            var run = raw[k], id = raw[k + 1];
            for (i = 0; i < run && pos < n; i++) data[pos++] = id;
            counts[id] += run;
        }
        counts[0] = 0;
        var pal = [];
        for (k = 0; k < p.pal.length; k++) {
            var hx = parseInt(p.pal[k], 16);
            pal.push([(hx >> 16) & 255, (hx >> 8) & 255, hx & 255]);
        }
        return { key: key, w: p.w, h: p.h, data: data, pal: pal, pn: p.pn || null, grain: p.grain || null, counts: counts, ok: pos === n };
    }

    function pack(file) {
        if (!_packs.hasOwnProperty(file)) _packs[file] = readJson(DIR + file);
        return _packs[file];
    }

    function count() { return index().count | 0; }

    function get(n) {
        var ix = index(), ps = ix.packs || [];
        for (var i = 0; i < ps.length; i++) {
            if (n < ps[i].from || n > ps[i].to) continue;
            var pk = pack(ps[i].file);
            if (!pk) return null;
            for (var j = 0; j < pk.levels.length; j++) {
                var lv = pk.levels[j];
                if (lv.id !== n) continue;
                if (!_pics[lv.pic]) {
                    var src = pk.pics[lv.pic];
                    if (!src) return null;
                    _pics[lv.pic] = decodePic(lv.pic, src);
                }
                return { lv: lv, pic: _pics[lv.pic] };
            }
        }
        return null;
    }

    /** Bỏ cache (đổi gói CDN trong phiên / test). */
    function reset() { _index = null; _packs = {}; _pics = {}; }

    /**
     * Số màn người chơi thấy -> số màn trong gói. Hết gói thì quay vòng như bản gốc (GR 7.x:
     * idx = level <= max ? level : ((level - 6) % (max - 5)) + 6, tức lặp 6..max; anh 12/11: 30 màn trước, sau mở rộng).
     */
    function indexFor(level) {
        var max = count();
        level = Math.max(1, level | 0);
        if (max < 1) return 1;
        if (level <= max) return level;
        if (max <= 6) return ((level - 1) % max) + 1;
        return ((level - 6) % (max - 5)) + 6;
    }

    return { DIR: DIR, count: count, get: get, reset: reset, readText: null, b64decode: b64decode, indexFor: indexFor };
})();
