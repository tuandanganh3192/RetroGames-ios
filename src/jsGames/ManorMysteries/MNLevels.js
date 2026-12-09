// FILE: src/jsGames/ManorMysteries/MNLevels.js
/**
 * Nạp pack vụ cố định (tools/mn/build-pack.js -> res/ManorMysteries/levels/<mức>.json, 30 vụ / mức, máy nào cũng giống).
 * Gói nạp lười bằng jsb.fileUtils.getStringFromFile (harness node gán MNLevels.readText).
 *
 *   MNLevels.count('easy') -> 30;  MNLevels.get('easy', 3) -> bàn đã MNRules.prepare (bản sao, sửa thoải mái) | null
 */
var MNLevels = (function () {
    var DIR = 'res/ManorMysteries/levels/';
    var _packs = {};

    function readText(path) {
        if (MNLevels.readText) return MNLevels.readText(path);
        var fu = typeof jsb !== 'undefined' && jsb.fileUtils ? jsb.fileUtils : null;
        if (!fu) return '';
        if (fu.isFileExist && !fu.isFileExist(path)) return '';
        return fu.getStringFromFile(path) || '';
    }

    function pack(lv) {
        if (!_packs.hasOwnProperty(lv)) {
            var t = readText(DIR + lv + '.json'), p = null;
            if (!t) { if (typeof MNDiag !== 'undefined' && !/^(daily|event)\//.test(lv)) MNDiag.once('mn_missing', DIR + lv + '.json'); }
            else { try { p = JSON.parse(t); } catch (e) { cc.log('MNLevels: JSON hong ' + lv + ': ' + e); } }
            _packs[lv] = p;
        }
        return _packs[lv];
    }

    function count(lv) { var p = pack(lv); return p && p.cases ? p.cases.length : 0; }

    function get(lv, idx) {
        var p = pack(lv);
        if (!p || !p.cases || idx < 1 || idx > p.cases.length) return null;
        var P = JSON.parse(JSON.stringify(p.cases[idx - 1]));
        P.idx = idx;
        return MNRules.prepare(P);
    }

    /** Thông tin nhẹ cho thẻ ở sảnh (không prepare). */
    function info(lv, idx) {
        var p = pack(lv);
        return p && p.cases && p.cases[idx - 1] ? p.cases[idx - 1] : null;
    }

    return { count: count, get: get, info: info, readText: null };
})();
