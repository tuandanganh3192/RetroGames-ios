// FILE: src/jsGames/Meowdoku/MDRedDot.js
/**
 * MDRedDot — RedDotCenter gốc (autoload scripts/module/ui/red_dot/red_dot_center.gd) + DotName (dot_name.gd).
 *
 * Bảng luật chấm đỏ: mỗi dot_id có điều kiện (cond) và có thể có hàm tiêu thụ (consume). Đếm = 1 khi cond đúng, 0 khi
 * sai; đổi thì phát count_changed(dot_id, count) — node red_dot.gd (MDWidgets.RedDot) nghe để hiện / ẩn.
 * Module thuần: cờ bền (GameState) và số tin Helpshift lấy qua host tiêm vào (MDRedDot.setHost), không đụng
 * localStorage. A/B đóng băng nhóm đối chứng:
 *   - bgm_test = 8 -> state 0 -> has_music_switch() = true (bgm_test_config.gd:64-65, :96-97, :112-113).
 *   - blind_mod_entry: gốc chỉ kiểm tra khác null, giá trị không dùng (red_dot_center.gd:122-126, :144-148).
 * Bỏ: nạp lại A/B (_on_ab_values_reloaded, red_dot_center.gd:216-221) — giá trị đã cố định.
 */
var MDRedDot = (function () {
    // dot_name.gd:16-31
    var DOT = {
        MUSIC_ENTRY: 'music_entry', MUSIC_SWITCH: 'music_switch', HELPSHIFT_UNREAD: 'helpshift_unread',
        PATTERN_ENTRY: 'pattern_entry', PATTERN_SWITCH: 'pattern_switch'
    };
    var HAS_MUSIC_SWITCH = true;        // bgm_test = 8 (agentA_part0.md §0.1; bgm_test_config.gd:112-113)

    var _host = {};
    var _counts = {};
    var _rules = {};
    var _handlers = {};

    /** Gọi hàm host (tên giống GameState / HelpshiftManager gốc); thiếu thì giá trị mặc định của người dùng mới. */
    function hostCall(name, dv) {
        var f = _host[name];
        if (typeof f !== 'function') return dv;
        try { return f(); } catch (e) { cc.log('MDRedDot host ' + name + ': ' + e); return dv; }
    }
    function hostDo(name) {
        var f = _host[name];
        if (typeof f === 'function') {
            try { f(); } catch (e) { cc.log('MDRedDot host ' + name + ': ' + e); }
        }
    }

    // ------------------------------------------------------------------ luật (red_dot_center.gd:58-152)
    function register(id, cond, consume) { _rules[id] = { cond: cond, consume: consume || null }; }
    // red_dot_center.gd:82-86: có công tắc nhạc và chưa bỏ chấm ở nút Settings
    register(DOT.MUSIC_ENTRY, function () {
        return HAS_MUSIC_SWITCH && !hostCall('is_music_entry_dot_dismissed', false);
    }, function () { hostDo('mark_music_entry_dot_dismissed'); });                         // :89-90
    // :98-102: có công tắc nhạc và người chơi chưa tự đổi nhạc (tiêu thụ thụ động: setting_page gọi refresh)
    register(DOT.MUSIC_SWITCH, function () {
        return HAS_MUSIC_SWITCH && !hostCall('is_music_user_modified', false);
    });
    // :110-111: HelpshiftManager.get_unread_count() > 0 (bản clone không có Helpshift -> host mặc định 0)
    register(DOT.HELPSHIFT_UNREAD, function () { return hostCall('get_unread_count', 0) > 0; });
    // :122-126
    register(DOT.PATTERN_ENTRY, function () {
        return !!hostCall('is_tutorial_done', false) && !hostCall('is_pattern_entry_dot_dismissed', false);
    }, function () { hostDo('mark_pattern_entry_dot_dismissed'); });                       // :129-130
    // :144-148
    register(DOT.PATTERN_SWITCH, function () {
        return !!hostCall('is_tutorial_done', false) && !hostCall('is_pattern_switch_dot_dismissed', false);
    }, function () { hostDo('mark_pattern_switch_dot_dismissed'); });                      // :151-152

    // ------------------------------------------------------------------ signal count_changed
    function on(sig, fn) { (_handlers[sig] || (_handlers[sig] = [])).push(fn); }
    function off(sig, fn) {
        var h = _handlers[sig];
        if (!h) return;
        var i = h.indexOf(fn);
        if (i >= 0) h.splice(i, 1);
    }
    function emit(sig, a, b) {
        var h = _handlers[sig];
        if (!h || !h.length) return;
        h = h.slice();
        for (var i = 0; i < h.length; i++) {
            try { h[i](a, b); } catch (e) { cc.log('MDRedDot ' + sig + ': ' + e + '\n' + (e && e.stack)); }
        }
    }

    // ------------------------------------------------------------------ API gốc
    /** _set_count (red_dot_center.gd:206-212): đổi thật mới phát count_changed. */
    function setCount(id, count) {
        if (id === '') return;
        if ((_counts[id] || 0) === count) return;
        _counts[id] = count;
        emit('count_changed', id, count);
    }
    /** refresh(dot_id) (:160-165): tính lại một luật. */
    function refresh(id) {
        var rule = _rules[id];
        if (!rule) { cc.log('MDRedDot.refresh: chua dang ky dot_id ' + id); return; }
        setCount(id, rule.cond() ? 1 : 0);
    }
    /** refresh_all() (:169-171). */
    function refreshAll() { for (var id in _rules) if (_rules.hasOwnProperty(id)) refresh(id); }
    /** dismiss(dot_id) (:177-188): luật có consume — đang bật thì tiêu thụ (ghi cờ bền) rồi tính lại. */
    function dismiss(id) {
        var rule = _rules[id];
        if (!rule) { cc.log('MDRedDot.dismiss: chua dang ky dot_id ' + id); return; }
        if (!rule.consume) { cc.log('MDRedDot.dismiss: dot ' + id + ' khong co consume, goi refresh()'); return; }
        if (rule.cond()) rule.consume();
        refresh(id);
    }
    function getCount(id) { return _counts[id] || 0; }

    /**
     * Host = các hàm của GameState / HelpshiftManager mà luật cần (tên gốc, không tham số):
     * is_music_entry_dot_dismissed() -> bool, mark_music_entry_dot_dismissed(), is_music_user_modified() -> bool,
     * is_tutorial_done() -> bool, is_pattern_entry_dot_dismissed() -> bool, mark_pattern_entry_dot_dismissed(),
     * is_pattern_switch_dot_dismissed() -> bool, mark_pattern_switch_dot_dismissed(), get_unread_count() -> int.
     * Đặt host xong thì refresh_all() như _ready gốc (:40-50).
     */
    function setHost(h) {
        _host = h || {};
        refreshAll();
    }

    refreshAll();       // _ready (red_dot_center.gd:50): người dùng mới, host mặc định

    return {
        DOT: DOT,
        setHost: setHost,
        refresh: refresh, refresh_all: refreshAll, dismiss: dismiss,
        is_on: function (id) { return getCount(id) > 0; },
        get_count: getCount,
        on: on, off: off,
        /** PANDOKU (08/12): rời game (MDController.teardown) -> bỏ handler của các node RedDot đã huỷ cùng scene. */
        resetHandlers: function () { _handlers = {}; },
        /** Kiểm thử: số handler đang nối count_changed. */
        _handlerCount: function () { return (_handlers.count_changed || []).length; }
    };
})();
