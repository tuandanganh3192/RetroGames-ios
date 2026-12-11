// FILE: src/jsGames/AtticStash/ASLevels.js
/**
 * Nạp màn Attic Stash BẢN 2 (vật lý: làn + mặt đỡ + lớp phủ, SINH MÁY bằng tools/as/build-pack.py --v2, không sửa tay):
 *   res/AtticStash/levels2/index.json  {v, count, packs: [{file, from, to}]}
 *   res/AtticStash/levels2/pack_NNN.json {v: 2, tray, scene, levels: [{id, tag, tray, v, scene, thr, kinds: [tên],
 *                                         lanes: [{s, r, b}], items: [{k, x, y, w, h, z, ln, st, lit}], bot}]}
 *   res/AtticStash/items/geom.json      hình học từng loại món (mặt nạ 32x32, đáy, mặt trên phẳng...) — tools/as/as2_geom.py
 *   res/AtticStash/bg/<scene>.json      nền: mặt đặt, lớp phủ trước (gờ kệ / khung hộc / vách thùng), nắng, dải nối — as2_bg.py
 * geom + nền nạp MỘT lần rồi ASGeom.register (luật ASCore / bot ASBot / chạm ASBoard đều đi qua ASGeom).
 * Gói nạp lười bằng jsb.fileUtils.getStringFromFile (harness node gán ASLevels.readText).
 *
 *   ASLevels.count(); ASLevels.get(level) -> bản SAO màn (game sửa thoải mái) | null; ASLevels.scene(tên) -> JSON nền | null
 * Màn sau màn cuối của gói: quay vòng màn 11..cuối (bỏ các màn dạy).
 */
var ASLevels = (function () {
    var DIR = 'res/AtticStash/levels2/', GEOM = 'res/AtticStash/items/geom.json', BG = 'res/AtticStash/bg/', LOOP_FROM = 11;
    var _index = null, _packs = {}, _geom = false, _bgs = {};

    function readText(path) {
        if (ASLevels.readText) return ASLevels.readText(path);
        var fu = typeof jsb !== 'undefined' && jsb.fileUtils ? jsb.fileUtils : null;
        if (!fu) return '';
        if (fu.isFileExist && !fu.isFileExist(path)) return '';
        return fu.getStringFromFile(path) || '';
    }

    function readJson(path) {
        var t = readText(path);
        if (!t) { if (typeof ASDiag !== 'undefined') ASDiag.once('as_missing', path); return null; }
        try { return JSON.parse(t); } catch (e) { cc.log('ASLevels: JSON hong ' + path + ': ' + e); return null; }
    }

    function index() {
        if (!_index) _index = readJson(DIR + 'index.json') || { count: 0, packs: [] };
        return _index;
    }

    function count() { return index().count | 0; }

    /** Số màn trong gói ứng với màn người chơi thấy (sau màn cuối thì quay vòng LOOP_FROM..cuối). */
    function indexFor(level) {
        var n = count();
        level = Math.max(1, level | 0);
        if (!n || level <= n) return level;
        var from = Math.min(LOOP_FROM, n), span = n - from + 1;
        return from + (level - n - 1) % span;
    }

    function pack(file) {
        if (!_packs.hasOwnProperty(file)) _packs[file] = readJson(DIR + file);
        return _packs[file];
    }

    function raw(id) {
        var ps = index().packs || [];
        for (var i = 0; i < ps.length; i++) {
            if (id < ps[i].from || id > ps[i].to) continue;
            var pk = pack(ps[i].file);
            if (!pk || !pk.levels) return null;
            for (var j = 0; j < pk.levels.length; j++) if (pk.levels[j].id === id) return pk.levels[j];
        }
        return null;
    }

    /** Hình học món (geom.json) -> ASGeom, một lần. */
    function geom() {
        if (!_geom) {
            var g = readJson(GEOM);
            if (g) { ASGeom.register(g); _geom = true; }
        }
        return _geom;
    }

    /** JSON nền `name` (bg/<name>.json), nạp + ASGeom.register một lần. */
    function scene(name) {
        name = name || 'shelf_01';
        if (!_bgs.hasOwnProperty(name)) {
            _bgs[name] = readJson(BG + name + '.json');
            if (_bgs[name]) ASGeom.register(null, name, _bgs[name]);
        }
        return _bgs[name];
    }

    function copy(lv) { return JSON.parse(JSON.stringify(lv)); }

    /** Màn người chơi thấy `level` -> bản sao ({id, tray, kinds, lanes, items, tag, scene, ...}) hoặc null. */
    function get(level) {
        var id = indexFor(level), r = raw(id);
        if (!r) return null;
        var lv = copy(r);
        lv.v = 2;
        lv.scene = lv.scene || 'shelf_01';
        lv.tray = Math.max(3, Math.min(9, lv.tray || 7));    // khay THEO MÀN (5-8 dự kiến, anh 20/11), thiếu thì 7
        if (!geom() || !scene(lv.scene)) { cc.log('ASLevels: thieu geom / nen ' + lv.scene); return null; }
        lv.level = level;
        return lv;
    }

    return { count: count, indexFor: indexFor, get: get, scene: scene,
             _reset: function () { _index = null; _packs = {}; _geom = false; _bgs = {}; } };
})();
