// FILE: src/jsGames/Meowdoku/MDSession.js
/**
 * MDSession — SessionManager gốc (scripts/module/session/session_manager.gd) cho clone Meowdoku.
 *
 * Phiên mới = mở app (start) hoặc quay lại app sau khi rời > 30 phút (SESSION_REFRESH_INTERVAL_SEC :13). Thời gian
 * chơi tiền cảnh đếm theo đoạn: bắt đầu lúc vào / quay lại, cộng dồn vào GameState (MDState.add_today_active_sec) mỗi
 * 60 s (Timer :45-51) và lúc rời app (:55-59). Tracker (grt time window :78) bỏ.
 *
 * ===== API (tên gốc + phần nối cocos) =====
 *   start()                 = _ready (:38-51): phiên mới + MDState.on_session_started() + record_cold_start_login(),
 *                             bắt đầu đoạn tiền cảnh. MDState.load() đã gọi sẵn (đừng gọi thêm lần nữa cho cùng lần mở).
 *   on_focus_out()          = NOTIFICATION_APPLICATION_FOCUS_OUT (:55-59)
 *   on_focus_in()           = NOTIFICATION_APPLICATION_FOCUS_IN (:60-63) -> _on_resume (:97-108)
 *   update(dt)              Timer 60 s (:46-51) nếu người gọi muốn tự bơm khung (thay cho / cùng với interval)
 *   bindAppEvents()         nghe cc.game EVENT_HIDE / EVENT_SHOW ('game_on_hide' / 'game_on_show') + interval 60 s
 *                           (gọi qua biến toàn cục MDSession, cờ cc._mdSessionHooks để nạp lại JS không nối trùng)
 *   unbindAppEvents()       gỡ các thứ trên        stop() = on_focus_out() + unbindAppEvents() (rời Meowdoku về portal)
 *   get_today_active_sec() (:82-87)   get_session_active_sec() (:91-95)   — gồm cả đoạn đang chạy
 *   session_id (chuỗi UUID v4, :126-137)   session_record (số lần quay lại trong phiên, :108)   — đọc qua thuộc tính
 *   SESSION_REFRESH_INTERVAL_SEC = 1800, ACTIVE_FLUSH_INTERVAL_SEC = 60
 *   signal session_changed(new_session_id) (:19): on('session_changed', fn) / off / once, hoặc
 *     session_changed.connect(fn) / .disconnect(fn) như Godot. Người nghe gốc: launcher.gd:111, level_rec_manager.gd:57.
 *   setNow(fn ms) (đồng hồ chung cho ticks + unix, mặc định Date.now) / setRandom(fn) (byte UUID, mặc định Math.random)
 */
var MDSession = (function () {
    var SESSION_REFRESH_INTERVAL_SEC = 30 * 60;                               // session_manager.gd:13
    var ACTIVE_FLUSH_INTERVAL_SEC = 60;                                       // :17

    var _nowFn = function () { return Date.now(); };
    var _rand = Math.random;
    function setNow(fn) { _nowFn = typeof fn === 'function' ? fn : function () { return Date.now(); }; }
    function setRandom(fn) { _rand = typeof fn === 'function' ? fn : Math.random; }
    function _ticks() { return _nowFn(); }                                     // Time.get_ticks_msec
    function _unix() { return Math.floor(_nowFn() / 1000); }                  // int(Time.get_unix_time_from_system())

    var API = null;                                                           // object trả ra (giữ session_id / session_record)
    var _lastPauseUnix = 0, _segStart = -1, _sessionActiveSec = 0;            // :24, :29, :36
    var _started = false, _inStart = false, _acc = 0;

    // ------------------------------------------------------------------ signal session_changed
    var _h = [];
    function on(sig, fn) { if (sig === 'session_changed' && typeof fn === 'function') _h.push({ fn: fn, once: false }); }
    function once(sig, fn) { if (sig === 'session_changed' && typeof fn === 'function') _h.push({ fn: fn, once: true }); }
    function off(sig, fn) {
        if (sig !== 'session_changed') return;
        for (var i = _h.length - 1; i >= 0; i--) if (_h[i].fn === fn) _h.splice(i, 1);
    }
    function has(sig, fn) {
        if (sig !== 'session_changed') return false;
        for (var i = 0; i < _h.length; i++) if (!fn || _h[i].fn === fn) return true;
        return false;
    }
    function _emitChanged(id) {
        var list = _h.slice();
        for (var i = 0; i < list.length; i++) {
            if (list[i].once) { var k = _h.indexOf(list[i]); if (k >= 0) _h.splice(k, 1); }
            try { list[i].fn(id); } catch (e) { if (typeof cc !== 'undefined') cc.log('MDSession session_changed: ' + e + '\n' + (e && e.stack)); }
        }
    }

    function _state(m, a) {
        if (typeof MDState === 'undefined' || typeof MDState[m] !== 'function') return undefined;
        return a === undefined ? MDState[m]() : MDState[m](a);
    }

    // ------------------------------------------------------------------ session_manager.gd
    // :126-137 — UUID v4 từ 16 byte ngẫu nhiên (bytes[6] = (b & 15) | 64, bytes[8] = (b & 63) | 128)
    function _generate_session_id() {
        var hex = '', i, b;
        for (i = 0; i < 16; i++) {
            b = Math.floor(_rand() * 256) & 255;
            if (i === 6) b = (b & 15) | 64;
            if (i === 8) b = (b & 63) | 128;
            hex += (b < 16 ? '0' : '') + b.toString(16);
        }
        return hex.substr(0, 8) + '-' + hex.substr(8, 4) + '-' + hex.substr(12, 4) + '-' + hex.substr(16, 4) + '-' + hex.substr(20, 12);
    }

    function _reset_session() {                                               // :110-114
        API.session_id = _generate_session_id();
        API.session_record = 1;
        _lastPauseUnix = _unix();
        _sessionActiveSec = 0;
    }

    // :38-51 — mở app. Chặn gọi lồng (MDState.load lười có thể gọi lại start trong lúc start đang chạy).
    function start() {
        if (_inStart) return;
        _inStart = true;
        try {
            _reset_session();
            _state('on_session_started');                                     // :41
            _state('record_cold_start_login');                                // :43
            _segStart = _ticks();                                             // :45
            _acc = 0;                                                         // Timer 60 s bắt đầu lại (:46-51)
            _started = true;
        } finally { _inStart = false; }
    }

    function _flush_active_segment() {                                        // :67-78
        if (_segStart < 0) return;
        var el = Math.floor((_ticks() - _segStart) / 1000);
        if (el <= 0) return;
        _state('add_today_active_sec', el);
        _sessionActiveSec += el;
        _segStart += el * 1000;
        // Tracker.try_track_grt_time_window: bỏ
    }

    function on_focus_out() {                                                 // :55-59
        if (!_started) return;
        _lastPauseUnix = _unix();
        _flush_active_segment();
        _segStart = -1;
    }

    function _on_resume() {                                                   // :97-108
        if (_lastPauseUnix === 0) return;
        var span = _unix() - _lastPauseUnix;
        if (span > SESSION_REFRESH_INTERVAL_SEC) {
            _reset_session();
            _emitChanged(API.session_id);
            _state('on_session_started');
        } else API.session_record += 1;
    }

    function on_focus_in() {                                                  // :60-63
        if (!_started) return;
        _segStart = _ticks();
        _on_resume();
    }

    function get_today_active_sec() {                                         // :82-87
        var base = _state('get_today_active_sec') || 0;
        if (_segStart < 0) return base;
        return base + Math.floor((_ticks() - _segStart) / 1000);
    }

    function get_session_active_sec() {                                       // :91-95
        if (_segStart < 0) return _sessionActiveSec;
        return _sessionActiveSec + Math.floor((_ticks() - _segStart) / 1000);
    }

    // Timer lặp 60 s (:46-51) bơm theo khung
    function update(dt) {
        if (!_started) return;
        _acc += dt;
        while (_acc >= ACTIVE_FLUSH_INTERVAL_SEC) {
            _acc -= ACTIVE_FLUSH_INTERVAL_SEC;
            _flush_active_segment();
        }
    }

    // ------------------------------------------------------------------ nối sự kiện app của cocos
    function unbindAppEvents() {
        if (typeof cc === 'undefined') return;
        var h = cc._mdSessionHooks;
        if (!h) return;
        try { if (h.hide && cc.eventManager) cc.eventManager.removeListener(h.hide); } catch (e) {}
        try { if (h.show && cc.eventManager) cc.eventManager.removeListener(h.show); } catch (e) {}
        try { if (h.timer !== null && h.timer !== undefined && typeof clearInterval === 'function') clearInterval(h.timer); } catch (e) {}
        cc._mdSessionHooks = null;
    }
    function bindAppEvents() {
        if (typeof cc === 'undefined') return;
        unbindAppEvents();
        var h = { hide: null, show: null, timer: null };
        var evHide = cc.game && cc.game.EVENT_HIDE ? cc.game.EVENT_HIDE : 'game_on_hide';
        var evShow = cc.game && cc.game.EVENT_SHOW ? cc.game.EVENT_SHOW : 'game_on_show';
        if (cc.eventManager && cc.eventManager.addCustomListener) {
            // gọi qua biến toàn cục: JS nạp lại trong phiên thì vẫn tới bản mới
            h.hide = cc.eventManager.addCustomListener(evHide, function () { MDSession.on_focus_out(); });
            h.show = cc.eventManager.addCustomListener(evShow, function () { MDSession.on_focus_in(); });
        }
        if (typeof setInterval === 'function') {
            h.timer = setInterval(function () { MDSession._flush_active_segment(); }, ACTIVE_FLUSH_INTERVAL_SEC * 1000);
        }
        cc._mdSessionHooks = h;
    }
    function stop() {
        on_focus_out();
        unbindAppEvents();
    }

    API = {
        SESSION_REFRESH_INTERVAL_SEC: SESSION_REFRESH_INTERVAL_SEC,
        ACTIVE_FLUSH_INTERVAL_SEC: ACTIVE_FLUSH_INTERVAL_SEC,
        session_id: '',
        session_record: 1,
        start: start,
        on_focus_out: on_focus_out,
        on_focus_in: on_focus_in,
        update: update,
        get_today_active_sec: get_today_active_sec,
        get_session_active_sec: get_session_active_sec,
        bindAppEvents: bindAppEvents,
        unbindAppEvents: unbindAppEvents,
        stop: stop,
        isStarted: function () { return _started; },
        on: on, once: once, off: off, has: has,
        session_changed: {
            connect: function (fn) { if (!has('session_changed', fn)) on('session_changed', fn); },
            disconnect: function (fn) { off('session_changed', fn); },
            is_connected: function (fn) { return has('session_changed', fn); }
        },
        setNow: setNow,
        setRandom: setRandom,
        _flush_active_segment: _flush_active_segment,
        _generate_session_id: _generate_session_id
    };
    return API;
})();
