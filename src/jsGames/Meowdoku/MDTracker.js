// FILE: src/jsGames/Meowdoku/MDTracker.js
/**
 * MDTracker — phần Tracker (scripts/module/tracker/tracker.gd) mà luật game đọc lại: bộ đếm của ván (round stats,
 * :425-511) + mã ván. step_used vào SE / toast mèo / toast thắng (base_game_page.gd:2471, :2951, :6557, :6632),
 * hint_used vào game_page.gd:3871. Mọi sự kiện analytics của Tracker bỏ (portal không gửi).
 *   set_active_game_type(t) :443-452 — đặt loại ván, dict rỗng thì nạp lại bản đã lưu (mở lại ván dở).
 *   new_game_id(t) :461-477 — ván mới: xoá dict + thống kê tổng/ván đã lưu, lưu mã ván, increment_session_game_count
 *     (đếm ván của phiên cho inter_prob — base_game_page.gd:1433-1435).
 *   inc_stat(key[, delta]) :479-482 · get_stat(key) :485-486 · reset_round_stats() :490-495 · get_game_id() :436-437.
 *   reset(): mở game từ portal = mở app (dict trong bộ nhớ của Tracker rỗng).
 */
var MDTracker = (function () {
    var GameType = { NORMAL: 'normal', DAILY: 'daily', GOLDEN_FISH: 'golden_fish' };              // tracker.gd:301-306
    var GameStatus = { NEW: 'new', CONTINUE: 'continue', RESTART: 'restart', REPLAY: 'replay' };  // :309-317
    var ROUND_STAT_KEYS = ['hint_used', 'locate_used', 'mouse_used', 'hint_apply_used', 'hint_stop_used',  // :428-432
        'hint_detail_used', 'clear_used', 'step_used', 'erase_count', 'hint_cross_count', 'cat_click_num'];
    var HAS = Object.prototype.hasOwnProperty;

    var _active = '', _gameId = '', _main = {}, _daily = {};

    function _dict() { return _active === GameType.DAILY ? _daily : _main; }                     // :505-508
    function _clear(d) { for (var k in d) if (HAS.call(d, k)) delete d[k]; }
    function _empty(d) { for (var k in d) if (HAS.call(d, k)) return false; return true; }
    function _int(v) { v = Math.floor(Number(v)); return isFinite(v) ? v : 0; }
    function _st(m, a, b) {
        if (typeof MDState === 'undefined' || typeof MDState[m] !== 'function') return undefined;
        return MDState[m](a, b);
    }
    /** _gen_uuid (:1115-1124): UUID v4 (chỉ dùng làm mã ván). */
    function _gen_uuid() {
        var h = '';
        for (var i = 0; i < 16; i++) {
            var b = Math.floor(Math.random() * 256);
            if (i === 6) b = (b & 15) | 64;
            if (i === 8) b = (b & 63) | 128;
            h += (b < 16 ? '0' : '') + b.toString(16);
            if (i === 3 || i === 5 || i === 7 || i === 9) h += '-';
        }
        return h;
    }

    function get_game_id() { return _gameId; }
    function set_active_game_type(t) {
        _active = t;
        _gameId = _st('get_persisted_game_id', t) || '';
        var d = _dict();
        if (_empty(d)) {
            var p = _st('get_game_round_stats', t) || {};
            for (var k in p) if (HAS.call(p, k)) d[k] = p[k];
        }
    }
    function new_game_id(t) {
        _active = t;
        _gameId = _gen_uuid();
        _clear(_dict());
        _st('reset_game_total_stats', t);
        _st('reset_game_round_stats', t);
        _st('set_persisted_game_id', t, _gameId);
        _st('increment_session_game_count');
        return _gameId;
    }
    function inc_stat(key, delta) {
        var d = _dict();
        d[key] = _int(d[key]) + (delta === undefined ? 1 : _int(delta));
        _st('persist_game_round_stats', _active, d);
    }
    function get_stat(key) { return _int(_dict()[key]); }
    function reset_round_stats() {
        var d = _dict();
        for (var i = 0; i < ROUND_STAT_KEYS.length; i++) delete d[ROUND_STAT_KEYS[i]];
        _st('persist_game_round_stats', _active, d);
    }
    /** on_restart (:498-500) — LevelOps.on_restart_click: chơi lại -> xoá thống kê ván + đếm restart_count. */
    function on_restart() { reset_round_stats(); inc_stat('restart_count'); }
    function reset() { _active = ''; _gameId = ''; _main = {}; _daily = {}; }

    return {
        GameType: GameType, GameStatus: GameStatus, ROUND_STAT_KEYS: ROUND_STAT_KEYS,
        get_game_id: get_game_id, set_active_game_type: set_active_game_type, new_game_id: new_game_id,
        inc_stat: inc_stat, get_stat: get_stat, reset_round_stats: reset_round_stats, on_restart: on_restart, reset: reset
    };
})();
