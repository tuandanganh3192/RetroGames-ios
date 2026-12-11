// FILE: src/jsGames/Meowdoku/MDHaptic.js
/**
 * MDHaptic — VibrateManager (scripts/module/common/vibrate_manager.gd). Gọi bằng tên Pos (chuỗi):
 *   play_at(pos) :178-194 — tra bảng vị trí (:107-164); _Cond.VIBRATE_ADD chỉ rung khi AB vibrate_add bật (control 0
 *     -> không rung); _Cond.ALWAYS luôn rung (nếu công tắc rung trong cài đặt bật).
 *   play_vibrate(level) :310-311 — level = số thứ tự enum Level (0 LEVEL1 … 6 LEVEL7, 7 LEVEL10).
 *   vibrate(ms, amp) — cc.Device.vibrate(giây). Cocos không chỉnh biên độ: amp bỏ.
 *   set_enabled(on) / is_enabled() :275-285 — MDState gọi theo cài đặt vibration_on.
 * Bảng thời lượng: _map_low (:231-240). Bản gốc chọn _map_high khi VibratePlugin báo RAM > 3800 MB (:254-268); portal
 * không đọc được RAM nên giữ nhánh mặc định của chính code gốc (_is_high_ram = false).
 */
var MDHaptic = (function () {
    var Level = { LEVEL1: 0, LEVEL2: 1, LEVEL3: 2, LEVEL4: 3, LEVEL5: 4, LEVEL6: 5, LEVEL7: 6, LEVEL10: 7 };
    var ALWAYS = 0, VIBRATE_ADD = 1;
    var MAP_LOW = [[40, 10], [40, 80], [40, 200], [200, 50], [60, 250], [60, 300], [130, 50], [200, 50]];
    var L = Level, TABLE = {};

    function put(list, lv, cond) { for (var i = 0; i < list.length; i++) TABLE[list[i]] = [lv, cond]; }
    // _build_pos_table (:115-164)
    put(['SETTINGS_BTN', 'AVATAR_BTN', 'WIN_NEXT_BTN', 'OPTIONS_BTN', 'BLIND_MOD_BTN', 'RANK_CELL_FLY',
        'RANK_COLLECTOR_FLY', 'PROFILE_RENAME', 'PROFILE_AVATAR_TAB', 'PROFILE_FRAME_TAB', 'PROFILE_AVATAR_SELECT',
        'PROFILE_FRAME_SELECT', 'PROFILE_COSTUME_TAB', 'PROFILE_COSTUME_SELECT', 'BOARD_INTRO'], L.LEVEL2, VIBRATE_ADD);
    put(['SETTING_TOGGLE'], L.LEVEL3, VIBRATE_ADD);
    put(['STREAK_GIFT', 'RANK_GIFT_OPEN', 'RANK_GIFT_BOX_APPEAR'], L.LEVEL4, VIBRATE_ADD);
    put(['RANK_CHANGE_DROP', 'STREAK_DAY_NORMAL'], L.LEVEL5, VIBRATE_ADD);
    put(['STREAK_DAY_CHEST'], L.LEVEL4, VIBRATE_ADD);
    put(['STREAK_CHECK_IN'], L.LEVEL6, VIBRATE_ADD);
    put(['SETTING_CLOSE'], L.LEVEL2, VIBRATE_ADD);
    put(['SETTING_VIBRATION_ON'], L.LEVEL3, VIBRATE_ADD);
    put(['CELL_MARK', 'HINT_CLEAR', 'TUTORIAL_MARK', 'START_BTN', 'RANK_ENTRY_CLICK', 'STREAK_ENTRY_CLICK',
        'STREAK_CONTINUE', 'STREAK_GO_PLAY', 'DAILY_ENTRY_CLICK'], L.LEVEL2, ALWAYS);
    put(['CELL_PLACE_CAT', 'CELL_ERROR', 'TUTORIAL_CAT', 'CHEAT_VIBRATE'], L.LEVEL3, ALWAYS);
    put(['TOOL_USE', 'GAME_FAIL', 'DAILY_FAIL'], L.LEVEL4, ALWAYS);
    put(['GAME_WIN', 'DAILY_WIN', 'TUTORIAL_WIN'], L.LEVEL5, ALWAYS);

    var Pos = {};
    for (var k in TABLE) if (TABLE.hasOwnProperty(k)) Pos[k] = k;

    var _enabled = false;                    // PANDOKU 16/11: rung mặc định tắt (MDState.load bật lại theo cài đặt)
    function set_enabled(on) { _enabled = !!on; }
    function is_enabled() { return _enabled; }

    function vibrate(ms, amp) {
        if (typeof cc === 'undefined' || !cc.Device || typeof cc.Device.vibrate !== 'function') return;
        try { cc.Device.vibrate(Math.max(0, ms) / 1000); } catch (e) { cc.log('MDHaptic vibrate: ' + e); }
    }
    function play_vibrate(level) {
        if (!_enabled) return;
        var d = MAP_LOW[level];
        if (d) vibrate(d[0], d[1]);
    }
    function _vibrate_add_on() {
        try { return typeof MDAB !== 'undefined' && MDAB.vibrate_add ? !!MDAB.vibrate_add.is_enabled() : false; }
        catch (e) { return false; }
    }
    function play_at(pos) {
        var e = TABLE[pos];
        if (!e || !_enabled) return;
        if (e[1] === VIBRATE_ADD && !_vibrate_add_on()) return;
        play_vibrate(e[0]);
    }

    return {
        Level: Level, Pos: Pos, play_at: play_at, play_vibrate: play_vibrate, vibrate: vibrate,
        set_enabled: set_enabled, is_enabled: is_enabled, _table: TABLE
    };
})();
