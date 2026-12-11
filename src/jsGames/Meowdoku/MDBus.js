// FILE: src/jsGames/Meowdoku/MDBus.js
/**
 * MDBus — EventBus gốc (scripts/module/event_bus/event_bus.gd) + hằng EventName (event_bus/event_name.gd) cho clone
 * Meowdoku. Gọi đúng tên gốc:  EventBus.emit_event(EventName.X, d) -> MDBus.emit_event(MDBus.EventName.X, d).
 *
 * Bản gốc: mỗi tên sự kiện "miền.hành_động" thành một user signal (lần đầu dùng), emit_event phát signal đó rồi phát
 * any_event(tên, payload). Trong bản 1.19.1 KHÔNG có nơi nào đăng ký nghe (chỉ dòng thời gian debug / Tracker), nên
 * emit_event ở đây rẻ: không ai nghe thì chỉ kiểm tên rồi thôi (analytics bỏ).
 *
 * ===== API (tên gốc) =====
 *   emit_event(name, payload = {})   event_bus.gd:35-39 — tên thiếu dấu '.' thì log lỗi rồi bỏ (push_error :79-81)
 *   on(name, fn, flags = 0)          :46-51 — đã nối rồi thì thôi; flags & CONNECT_ONE_SHOT (4) = nghe một lần
 *   once(name, fn)                   :55-56
 *   off(name, fn)                    :60-64
 *   has_listener(name) -> bool       :68-69
 *   subscribe / unsubscribe          = on / off (tên gọi khác cho bản port trang)
 *   any_event.connect(fn(name, payload)) / any_event.disconnect(fn) / any_event.is_connected(fn)   signal :23
 *   EventName.{SETTING_TOGGLE, SOUND_PLAY, ...}   28 hằng của event_name.gd (giá trị y nguyên)
 *   CONNECT_ONE_SHOT = 4             Object.CONNECT_ONE_SHOT của Godot
 * Callback lỗi: bắt lại, cc.log, các callback sau vẫn chạy (Godot báo lỗi rồi gọi tiếp).
 */
var MDBus = (function () {
    // event_name.gd — tên hằng / giá trị y nguyên (số dòng ghi cạnh)
    var EventName = {
        SETTING_TOGGLE: 'setting.toggle',          // :23  payload {name, on[, src]} (game_state.gd:2367-2373)
        SOUND_PLAY: 'sound.play',                  // :37
        SOUND_STOP: 'sound.stop',                  // :39
        SOUND_SILENT: 'sound.silent',              // :41
        SOUND_BGM: 'sound.bgm',                    // :44
        VIBRATE_PLAY: 'vibrate.play',              // :54
        GAME_CELL: 'game.cell',                    // :62
        GAME_BOARD_BATCH: 'game.board_batch',      // :64
        GAME_BOARD_HEAL: 'game.board_heal',        // :66
        LOG_ERROR: 'log.error',                    // :73
        LOG_WARNING: 'log.warning',                // :75
        LOG_PRINT: 'log.print',                    // :78
        TRACK_EVENT: 'track.event',                // :88
        UI_SHOW: 'ui.show',                        // :103
        UI_HIDE: 'ui.hide',                        // :105
        UI_BACK_KEY: 'ui.back_key',                // :110
        UI_TAP_BLOCKED: 'ui.tap_blocked',          // :113
        UI_SHOW_SKIPPED: 'ui.show_skipped',        // :117
        UI_HIDE_SKIPPED: 'ui.hide_skipped',        // :119
        UI_HIDE_ABORTED: 'ui.hide_aborted',        // :121
        UI_OCCLUSION: 'ui.occlusion',              // :126
        UI_ASYNC_LOAD: 'ui.async_load',            // :128
        UI_MASK: 'ui.mask',                        // :130
        UI_Z_COMPACT: 'ui.z_compact',              // :132
        AB_DYE: 'ab.dye',                          // :147  payload {key, value[, sdk]} (ab_config_base.gd:195-201)
        AB_TAG: 'ab.tag',                          // :155  payload {timing, n, tag} (abtest_manager.gd:1131-1136)
        INPUT_TAP: 'input.tap',                    // :175
        AD_NOT_READY: 'ad.not_ready'               // :193
    };
    var CONNECT_ONE_SHOT = 4;

    var _known = {};      // _known (event_bus.gd:29): tên đã thành signal
    var _slots = {};      // tên -> [{fn, once, dead}] — danh sách kết nối của signal
    var _any = [];        // any_event

    function _log(s) { if (typeof cc !== 'undefined' && cc.log) cc.log(s); }

    // _ensure_signal (event_bus.gd:76-89). has_signal trùng tên: tên có dấu '.' không bao giờ trùng signal của Node.
    function _ensure(name) {
        if (Object.prototype.hasOwnProperty.call(_known, name)) return true;
        if (typeof name !== 'string' || name.indexOf('.') < 0) {
            _log('MDBus: tên sự kiện "' + name + '" thiếu dấu "." (miền.hành_động) — dùng hằng EventName');
            return false;
        }
        _known[name] = true;
        _slots[name] = [];
        return true;
    }

    function _find(list, fn) {
        for (var i = 0; i < list.length; i++) if (list[i].fn === fn && !list[i].dead) return i;
        return -1;
    }

    // gọi lần lượt trên bản chụp danh sách (kết nối gỡ giữa chừng thì bỏ qua), ONE_SHOT gỡ trước khi gọi như Godot
    function _call(list, args) {
        var snap = list.slice();
        for (var i = 0; i < snap.length; i++) {
            var s = snap[i];
            if (s.dead) continue;
            if (s.once) {
                s.dead = true;
                var k = list.indexOf(s);
                if (k >= 0) list.splice(k, 1);
            }
            try { s.fn.apply(null, args); } catch (e) { _log('MDBus callback lỗi: ' + e + '\n' + (e && e.stack)); }
        }
    }

    // event_bus.gd:35-39
    function emit_event(name, payload) {
        if (payload === undefined || payload === null) payload = {};
        if (!_ensure(name)) return;
        if (_slots[name].length) _call(_slots[name], [payload]);
        if (_any.length) _call(_any, [name, payload]);
    }

    // event_bus.gd:46-51
    function on(name, fn, flags) {
        if (!_ensure(name) || typeof fn !== 'function') return;
        if (_find(_slots[name], fn) >= 0) return;
        _slots[name].push({ fn: fn, once: !!((flags | 0) & CONNECT_ONE_SHOT), dead: false });
    }

    // event_bus.gd:55-56
    function once(name, fn) { on(name, fn, CONNECT_ONE_SHOT); }

    // event_bus.gd:60-64
    function off(name, fn) {
        if (!Object.prototype.hasOwnProperty.call(_known, name)) return;
        var list = _slots[name], k = _find(list, fn);
        if (k >= 0) { list[k].dead = true; list.splice(k, 1); }
    }

    // event_bus.gd:68-69
    function has_listener(name) {
        return Object.prototype.hasOwnProperty.call(_known, name) && _slots[name].length > 0;
    }

    // signal any_event(event_name, payload) (event_bus.gd:23) — cú pháp Godot: EventBus.any_event.connect(fn)
    var any_event = {
        connect: function (fn, flags) {
            if (typeof fn !== 'function' || _find(_any, fn) >= 0) return;
            _any.push({ fn: fn, once: !!((flags | 0) & CONNECT_ONE_SHOT), dead: false });
        },
        disconnect: function (fn) {
            var k = _find(_any, fn);
            if (k >= 0) { _any[k].dead = true; _any.splice(k, 1); }
        },
        is_connected: function (fn) { return _find(_any, fn) >= 0; }
    };

    return {
        EventName: EventName,
        CONNECT_ONE_SHOT: CONNECT_ONE_SHOT,
        emit_event: emit_event,
        on: on,
        once: once,
        off: off,
        has_listener: has_listener,
        subscribe: on,
        unsubscribe: off,
        any_event: any_event
    };
})();
